import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readAnalysisContext } from '../lib/analysisContext'
import { companyPeriodAnalysisFixture } from '../test/fixtures/api'

const { getCompanyPeriodAnalysisMock } = vi.hoisted(() => ({
  getCompanyPeriodAnalysisMock: vi.fn(),
}))

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof import('../lib/api')>('../lib/api')

  return {
    ...actual,
    getCompanyPeriodAnalysis: getCompanyPeriodAnalysisMock,
  }
})

import { ApiNetworkError } from '../lib/api'
import { AnalysisPage } from './AnalysisPage'

describe('AnalysisPage', () => {
  beforeEach(() => {
    getCompanyPeriodAnalysisMock.mockReset()
  })

  it('会按指标、观察、事实和运行元数据分区展示单期分析内容', async () => {
    getCompanyPeriodAnalysisMock.mockResolvedValue(companyPeriodAnalysisFixture)

    render(
      <MemoryRouter
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
        initialEntries={['/companies/1/analysis/20231231']}
      >
        <Routes>
          <Route path="/companies/:companyId/analysis/:periodId" element={<AnalysisPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: '示例企业' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '当前期间的一页关键信息' })).toBeInTheDocument()
    expect(screen.getByText('核心指标')).toBeInTheDocument()
    expect(screen.getByText('规则观察结果')).toBeInTheDocument()
    expect(screen.getByText('标准化事实明细')).toBeInTheDocument()
    expect(screen.getByText('分析任务信息')).toBeInTheDocument()

    expect(screen.getByText('当前值')).toBeInTheDocument()
    expect(screen.getByText('上期值')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '利润表' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '资产负债表' })).toBeInTheDocument()
    expect(screen.getByText('规则版本')).toBeInTheDocument()
    expect(screen.getByText(companyPeriodAnalysisFixture.analysisRun.ruleVersion)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '打开多期对比' })).toHaveAttribute(
      'href',
      '/companies/1/analysis/compare?fromPeriodId=20231231',
    )
    expect(readAnalysisContext().current).toMatchObject({
      analysisPeriodId: 20231231,
      companyId: 1,
      companyName: '示例企业',
      lastView: 'analysis',
    })
  })

  it('支持按指标分组聚焦，并按报表类型筛选事实明细', async () => {
    getCompanyPeriodAnalysisMock.mockResolvedValue(companyPeriodAnalysisFixture)

    render(
      <MemoryRouter
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
        initialEntries={['/companies/1/analysis/20231231']}
      >
        <Routes>
          <Route path="/companies/:companyId/analysis/:periodId" element={<AnalysisPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: '示例企业' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /全部指标/i })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { name: '盈利能力' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '偿债与流动性' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /盈利能力/i }))

    expect(screen.getByRole('button', { name: /盈利能力/i })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('当前已聚焦 盈利能力，更适合快速对照同类指标。')).toBeInTheDocument()
    expect(screen.getByText('毛利率')).toBeInTheDocument()
    expect(screen.queryByText('流动比率')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /资产负债表/i }))

    expect(screen.getByRole('button', { name: /资产负债表/i })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('当前仅展示 资产负债表 的事实明细。')).toBeInTheDocument()
    expect(screen.getByText('资产总计')).toBeInTheDocument()
    expect(screen.queryByText('营业收入')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /全部报表/i }))

    expect(screen.getByText('营业收入')).toBeInTheDocument()
    expect(screen.getByText('资产总计')).toBeInTheDocument()
  })

  it('在请求失败时展示统一的网络错误提示', async () => {
    getCompanyPeriodAnalysisMock.mockRejectedValue(new ApiNetworkError())

    render(
      <MemoryRouter
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
        initialEntries={['/companies/1/analysis/20231231']}
      >
        <Routes>
          <Route path="/companies/:companyId/analysis/:periodId" element={<AnalysisPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('网络连接失败')).toBeInTheDocument()
    expect(
      screen.getByText('无法连接到后端服务，请确认本地服务已启动，并检查开发代理或网络配置。'),
    ).toBeInTheDocument()
  })
})
