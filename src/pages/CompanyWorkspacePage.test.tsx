import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiHttpError } from '../lib/api'
import { saveAnalysisContext } from '../lib/analysisContext'
import { saveRecentCompany, saveRecentImport } from '../lib/recentHistory'
import { companyPeriodListFixture } from '../test/fixtures/api'

const { getCompanyPeriodsMock } = vi.hoisted(() => ({
  getCompanyPeriodsMock: vi.fn(),
}))

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof import('../lib/api')>('../lib/api')

  return {
    ...actual,
    getCompanyPeriods: getCompanyPeriodsMock,
  }
})

import { CompanyWorkspacePage } from './CompanyWorkspacePage'

function renderCompanyWorkspacePage(initialEntry = '/companies') {
  render(
    <MemoryRouter
      future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      initialEntries={[initialEntry]}
    >
      <Routes>
        <Route path="/companies" element={<CompanyWorkspacePage />} />
        <Route path="/companies/:companyId" element={<CompanyWorkspacePage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('CompanyWorkspacePage', () => {
  beforeEach(() => {
    getCompanyPeriodsMock.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('会展示最近导入与最近公司的快捷入口，并支持清空最近导入', async () => {
    saveRecentImport({
      companyId: 1,
      companyName: '示例企业',
      importId: 101,
      lastViewedAt: '2026-04-18T10:00:00.000Z',
      periodId: 20231231,
      sourceReference: 'manual://demo',
      status: 'SUCCEEDED',
    })
    saveRecentCompany({
      companyId: 1,
      externalCode: 'DEMO-001',
      lastImportId: 101,
      lastViewedAt: '2026-04-18T10:05:00.000Z',
      latestPeriodId: 20231231,
      name: '示例企业',
      periodCount: 1,
    })

    renderCompanyWorkspacePage()

    expect(screen.getByRole('heading', { name: '最近访问' })).toBeInTheDocument()

    const importItem = screen.getByText('导入 #101').closest('li')
    expect(importItem).not.toBeNull()
    expect(within(importItem as HTMLElement).getByRole('link', { name: '打开导入状态' })).toHaveAttribute(
      'href',
      '/imports/101',
    )

    const companyItem = screen.getAllByText('示例企业')[0].closest('li')
    expect(companyItem).not.toBeNull()
    expect(within(companyItem as HTMLElement).getByRole('link', { name: '打开公司工作台' })).toHaveAttribute(
      'href',
      '/companies/1',
    )

    await userEvent.click(screen.getByRole('button', { name: '清空最近导入' }))

    expect(screen.queryByText('导入 #101')).not.toBeInTheDocument()
    expect(screen.getByText('示例企业')).toBeInTheDocument()
  })

  it('在未指定公司时可以恢复最近分析上下文', async () => {
    saveAnalysisContext({
      analysisPeriodId: 20231231,
      analysisPeriodLabel: '2023 年年度',
      companyId: 1,
      companyName: '示例企业',
      lastViewedAt: '2026-04-18T10:10:00.000Z',
      lastView: 'analysis',
      workspacePeriodId: 20231231,
      workspacePeriodLabel: '2023 年年度',
    })

    renderCompanyWorkspacePage('/companies')

    expect(screen.getByText('继续最近分析上下文')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '打开该公司工作台' })).toHaveAttribute('href', '/companies/1')
    expect(screen.getByRole('link', { name: '继续当前单期分析' })).toHaveAttribute(
      'href',
      '/companies/1/analysis/20231231',
    )
    expect(screen.getByRole('link', { name: '继续多期对比' })).toHaveAttribute(
      'href',
      '/companies/1/analysis/compare?fromPeriodId=20231231',
    )
  })

  it('在公司不存在时展示单独的空态说明', async () => {
    getCompanyPeriodsMock.mockRejectedValue(new ApiHttpError(404, '未找到对应资源，请检查输入的 ID 是否正确。', null))

    renderCompanyWorkspacePage('/companies/999')

    expect(await screen.findByText('未找到对应公司')).toBeInTheDocument()
    expect(screen.getByText('未找到公司 ID 为 999 的工作台数据。你可以回到导入页先创建首个期间，或从最近访问中重新进入已存在的公司。')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '前往导入页面' })).toHaveAttribute('href', '/imports/new')
  })

  it('在公司存在但没有期间时展示明确的空期间引导', async () => {
    getCompanyPeriodsMock.mockResolvedValue({
      ...companyPeriodListFixture,
      periods: [],
    })

    renderCompanyWorkspacePage('/companies/1')

    expect(await screen.findByRole('heading', { name: '示例企业' })).toBeInTheDocument()
    expect(screen.getByText('该公司暂无可分析期间')).toBeInTheDocument()
    expect(screen.getByText('多期对比尚未就绪')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '前往导入页面' })).toHaveAttribute('href', '/imports/new')
  })

  it('在公司存在且有期间时展示概览卡片、推荐入口和期间动作', async () => {
    getCompanyPeriodsMock.mockResolvedValue({
      ...companyPeriodListFixture,
      periods: [
        {
          periodId: 20221231,
          periodType: 'ANNUAL',
          fiscalYear: 2022,
          periodEndDate: '2022-12-31',
        },
        {
          periodId: 20231231,
          periodType: 'ANNUAL',
          fiscalYear: 2023,
          periodEndDate: '2023-12-31',
          restated: true,
        },
      ],
    })

    renderCompanyWorkspacePage('/companies/1')

    expect(await screen.findByRole('heading', { name: '示例企业' })).toBeInTheDocument()
    expect(screen.getByText('多期对比已就绪')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '打开最新单期分析' })).toHaveAttribute(
      'href',
      '/companies/1/analysis/20231231',
    )

    const periodListCard = screen.getByRole('heading', { name: '从时间轴进入分析' }).closest('article')
    expect(periodListCard).not.toBeNull()

    const periodItem = within(periodListCard as HTMLElement).getByText('2023 年年度').closest('li')
    expect(periodItem).not.toBeNull()
    expect(within(periodItem as HTMLElement).getByText('推荐从这里开始')).toBeInTheDocument()
    expect(within(periodItem as HTMLElement).getByText('重述期间')).toBeInTheDocument()
    expect(within(periodItem as HTMLElement).getByRole('link', { name: '查看单期分析' })).toHaveAttribute(
      'href',
      '/companies/1/analysis/20231231',
    )
    expect(within(periodItem as HTMLElement).getByRole('link', { name: '查看多期对比' })).toHaveAttribute(
      'href',
      '/companies/1/analysis/compare?fromPeriodId=20231231',
    )
  })

  it('可以通过回车键提交公司工作台查询表单', async () => {
    getCompanyPeriodsMock.mockResolvedValue(companyPeriodListFixture)

    renderCompanyWorkspacePage('/companies')

    await userEvent.type(screen.getByLabelText('公司 ID'), '1{enter}')

    expect(await screen.findByRole('heading', { name: '示例企业' })).toBeInTheDocument()
    expect(getCompanyPeriodsMock).toHaveBeenCalledWith('1')
  })
})
