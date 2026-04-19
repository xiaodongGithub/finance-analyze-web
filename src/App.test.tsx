import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_IMPORT_REQUEST } from './lib/samplePayload'
import {
  companyComparisonFixture,
  companyPeriodAnalysisFixture,
  companyPeriodListFixture,
  importAcceptedResponseFixture,
  importStatusResponseFixture,
} from './test/fixtures/api'

const {
  getCompanyComparisonMock,
  getCompanyPeriodAnalysisMock,
  getCompanyPeriodsMock,
  getImportStatusMock,
  submitFinancialStatementImportMock,
} = vi.hoisted(() => ({
  getCompanyComparisonMock: vi.fn(),
  getCompanyPeriodAnalysisMock: vi.fn(),
  getCompanyPeriodsMock: vi.fn(),
  getImportStatusMock: vi.fn(),
  submitFinancialStatementImportMock: vi.fn(),
}))

vi.mock('./lib/api', async () => {
  const actual = await vi.importActual<typeof import('./lib/api')>('./lib/api')

  return {
    ...actual,
    getCompanyComparison: getCompanyComparisonMock,
    getCompanyPeriodAnalysis: getCompanyPeriodAnalysisMock,
    getCompanyPeriods: getCompanyPeriodsMock,
    getImportStatus: getImportStatusMock,
    submitFinancialStatementImport: submitFinancialStatementImportMock,
  }
})

import App from './App'

const companyPeriodListFlowFixture = {
  ...companyPeriodListFixture,
  periods: [
    companyPeriodListFixture.periods[0],
    {
      periodEndDate: '2022-12-31',
      periodId: 20221231,
      periodType: 'ANNUAL',
      fiscalYear: 2022,
    },
  ],
}

const REACT_ROUTER_FUTURE_WARNING = 'React Router Future Flag Warning'
const JSDOM_NAVIGATION_WARNING = 'Not implemented: navigation (except hash changes)'
const originalConsoleError = console.error
const originalConsoleWarn = console.warn

async function runFlowStep(step: string, action: () => Promise<void>) {
  try {
    await action()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`主流程步骤失败：${step}\n${message}`)
  }
}

function renderAppAt(path: string) {
  window.history.pushState({}, '', path)
  render(<App />)
}

describe('App MVP flow regression', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation((message, ...args) => {
      if (typeof message === 'string' && message.includes(JSDOM_NAVIGATION_WARNING)) {
        return
      }

      originalConsoleError(message, ...args)
    })
    vi.spyOn(console, 'warn').mockImplementation((message, ...args) => {
      if (typeof message === 'string' && message.includes(REACT_ROUTER_FUTURE_WARNING)) {
        return
      }

      originalConsoleWarn(message, ...args)
    })
    submitFinancialStatementImportMock.mockReset()
    getImportStatusMock.mockReset()
    getCompanyPeriodsMock.mockReset()
    getCompanyPeriodAnalysisMock.mockReset()
    getCompanyComparisonMock.mockReset()

    submitFinancialStatementImportMock.mockResolvedValue(importAcceptedResponseFixture)
    getImportStatusMock.mockResolvedValue(importStatusResponseFixture)
    getCompanyPeriodsMock.mockResolvedValue(companyPeriodListFlowFixture)
    getCompanyPeriodAnalysisMock.mockResolvedValue(companyPeriodAnalysisFixture)
    getCompanyComparisonMock.mockResolvedValue(companyComparisonFixture)
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    window.history.pushState({}, '', '/')
  })

  it('会按导入 -> 状态 -> 工作台 -> 单期分析 -> 多期对比跑通一条主流程', async () => {
    const user = userEvent.setup()

    renderAppAt('/imports/new')
    expect(screen.getByRole('link', { name: '跳到主要内容' })).toHaveAttribute('href', '#app-main')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'app-main')

    await runFlowStep('发起导入', async () => {
      expect(await screen.findByRole('heading', { name: '标准化财务报表导入编辑器' })).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: '提交导入' }))

      expect(submitFinancialStatementImportMock).toHaveBeenCalledTimes(1)
      expect(submitFinancialStatementImportMock).toHaveBeenCalledWith(DEFAULT_IMPORT_REQUEST)
      expect(await screen.findByText('导入请求已受理')).toBeInTheDocument()
    })

    await runFlowStep('打开导入状态页', async () => {
      await user.click(screen.getByRole('link', { name: '查看导入状态' }))

      expect(getImportStatusMock).toHaveBeenCalledWith(String(importAcceptedResponseFixture.importId))
      expect(await screen.findByRole('heading', { name: `导入 #${importStatusResponseFixture.importId}` })).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: '处理结果概览' })).toBeInTheDocument()
    })

    await runFlowStep('打开公司工作台', async () => {
      const importOverviewCard = screen
        .getByRole('heading', { name: `导入 #${importStatusResponseFixture.importId}` })
        .closest('article')

      expect(importOverviewCard).not.toBeNull()

      await user.click(within(importOverviewCard as HTMLElement).getByRole('link', { name: '打开公司工作台' }))

      expect(getCompanyPeriodsMock).toHaveBeenCalledWith(String(importStatusResponseFixture.companyId))
      expect(await screen.findByRole('heading', { name: companyPeriodListFixture.company.name })).toBeInTheDocument()
      expect(screen.getByText('多期对比已就绪')).toBeInTheDocument()
    })

    await runFlowStep('打开最新单期分析', async () => {
      await user.click(screen.getByRole('link', { name: '打开最新单期分析' }))

      expect(getCompanyPeriodAnalysisMock).toHaveBeenCalledWith(
        String(importStatusResponseFixture.companyId),
        String(importStatusResponseFixture.periodId),
      )
      expect(await screen.findByRole('heading', { name: '当前期间的一页关键信息' })).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: '核心财务指标' })).toBeInTheDocument()
    })

    await runFlowStep('打开多期对比', async () => {
      await user.click(screen.getByRole('link', { name: '打开多期对比' }))

      expect(getCompanyComparisonMock).toHaveBeenCalledWith(String(importStatusResponseFixture.companyId))
      expect(await screen.findByText('对比概览')).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: '盈利能力' })).toBeInTheDocument()
    })
  }, 10000)
})
