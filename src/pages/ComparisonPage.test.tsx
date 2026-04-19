import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveAnalysisContext } from '../lib/analysisContext'
import { companyComparisonFixture } from '../test/fixtures/api'

const { getCompanyComparisonMock } = vi.hoisted(() => ({
  getCompanyComparisonMock: vi.fn(),
}))

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof import('../lib/api')>('../lib/api')

  return {
    ...actual,
    getCompanyComparison: getCompanyComparisonMock,
  }
})

import { ApiNetworkError } from '../lib/api'
import { ComparisonPage } from './ComparisonPage'

describe('ComparisonPage', () => {
  beforeEach(() => {
    getCompanyComparisonMock.mockReset()
  })

  it('会按指标维度分组，并清晰区分无可比上期与上期指标缺失', async () => {
    getCompanyComparisonMock.mockResolvedValue({
      ...companyComparisonFixture,
      periods: [
        {
          ...companyComparisonFixture.periods[0],
          metrics: [
            {
              metricCode: 'REVENUE_GROWTH',
              metricLabel: '收入增长率',
              formula: '(本期收入-上期收入)/上期收入',
              metricValue: 0.12,
              priorMetricValue: 0.08,
              deltaValue: 0.04,
              deltaStatus: 'CALCULATED',
            },
            {
              metricCode: 'NET_MARGIN',
              metricLabel: '净利率',
              formula: '净利润/营业收入',
              metricValue: 0.16,
              priorMetricValue: null,
              deltaValue: null,
              deltaStatus: 'NO_PRIOR_PERIOD',
            },
            {
              metricCode: 'CURRENT_RATIO',
              metricLabel: '流动比率',
              formula: '流动资产/流动负债',
              metricValue: 1.68,
              priorMetricValue: null,
              deltaValue: null,
              deltaStatus: 'MISSING_PRIOR_METRIC',
            },
            {
              metricCode: 'OPERATING_CASH_FLOW_TO_NET_INCOME',
              metricLabel: '经营现金净流量/净利润',
              formula: '经营现金净流量/净利润',
              metricValue: 1.1,
              priorMetricValue: 0.95,
              deltaValue: 0.15,
              deltaStatus: 'CALCULATED',
            },
          ],
        },
      ],
    })

    render(
      <MemoryRouter
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
        initialEntries={['/companies/1/analysis/compare']}
      >
        <Routes>
          <Route path="/companies/:companyId/analysis/compare" element={<ComparisonPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: '示例企业' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '成长性' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '盈利能力' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '偿债与流动性' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '现金质量' })).toBeInTheDocument()
    expect(screen.getAllByText('可直接比较').length).toBeGreaterThan(0)
    expect(screen.getAllByText('无可比上期').length).toBeGreaterThan(0)
    expect(screen.getAllByText('上期指标缺失').length).toBeGreaterThan(0)
    expect(screen.getByText('无上期期间')).toBeInTheDocument()

    const profitabilitySection = screen.getByRole('heading', { name: '盈利能力' }).closest('article')
    expect(profitabilitySection).not.toBeNull()
    expect(within(profitabilitySection as HTMLElement).getByText('净利率')).toBeInTheDocument()

    const solvencySection = screen.getByRole('heading', { name: '偿债与流动性' }).closest('article')
    expect(solvencySection).not.toBeNull()
    expect(within(solvencySection as HTMLElement).getByText('流动比率')).toBeInTheDocument()
    expect(within(solvencySection as HTMLElement).getByText('存在上期期间，但上期该指标未生成，差值无法计算。')).toBeInTheDocument()
  })

  it('会保持从单期分析进入多期对比时的当前期间上下文', async () => {
    getCompanyComparisonMock.mockResolvedValue(companyComparisonFixture)

    render(
      <MemoryRouter
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
        initialEntries={['/companies/1/analysis/compare?fromPeriodId=20231231']}
      >
        <Routes>
          <Route path="/companies/:companyId/analysis/compare" element={<ComparisonPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: '示例企业' })).toBeInTheDocument()
    expect(screen.getByText('已恢复当前分析上下文')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回当前单期分析' })).toHaveAttribute(
      'href',
      '/companies/1/analysis/20231231',
    )
  })

  it('不会因为其他公司的历史上下文残留而显示错误返回入口', async () => {
    saveAnalysisContext({
      analysisPeriodId: 20241231,
      analysisPeriodLabel: '2024 年年度',
      companyId: 2,
      companyName: '其他公司',
      lastViewedAt: '2026-04-18T11:00:00.000Z',
      lastView: 'analysis',
    })
    getCompanyComparisonMock.mockResolvedValue(companyComparisonFixture)

    render(
      <MemoryRouter
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
        initialEntries={['/companies/1/analysis/compare']}
      >
        <Routes>
          <Route path="/companies/:companyId/analysis/compare" element={<ComparisonPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: '示例企业' })).toBeInTheDocument()
    expect(screen.queryByText('已恢复当前分析上下文')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '返回当前单期分析' })).not.toBeInTheDocument()
  })

  it('在请求失败时展示统一的网络错误提示', async () => {
    getCompanyComparisonMock.mockRejectedValue(new ApiNetworkError())

    render(
      <MemoryRouter
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
        initialEntries={['/companies/1/analysis/compare']}
      >
        <Routes>
          <Route path="/companies/:companyId/analysis/compare" element={<ComparisonPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('网络连接失败')).toBeInTheDocument()
    expect(
      screen.getByText('无法连接到后端服务，请确认本地服务已启动，并检查开发代理或网络配置。'),
    ).toBeInTheDocument()
  })

  it('支持切换图表和表格视图，并展示多期趋势图表', async () => {
    getCompanyComparisonMock.mockResolvedValue({
      ...companyComparisonFixture,
      periods: [
        {
          ...companyComparisonFixture.periods[0],
          period: {
            ...companyComparisonFixture.periods[0].period,
            fiscalYear: 2021,
            periodEndDate: '2021-12-31',
            periodId: 20211231,
          },
          priorPeriodId: null,
          metrics: [
            {
              metricCode: 'REVENUE_GROWTH',
              metricLabel: '收入增长率',
              formula: '(本期收入-上期收入)/上期收入',
              metricValue: 0.05,
              priorMetricValue: null,
              deltaValue: null,
              deltaStatus: 'NO_PRIOR_PERIOD',
            },
          ],
        },
        {
          ...companyComparisonFixture.periods[0],
          period: {
            ...companyComparisonFixture.periods[0].period,
            fiscalYear: 2022,
            periodEndDate: '2022-12-31',
            periodId: 20221231,
          },
          priorPeriodId: 20211231,
          metrics: [
            {
              metricCode: 'REVENUE_GROWTH',
              metricLabel: '收入增长率',
              formula: '(本期收入-上期收入)/上期收入',
              metricValue: 0.08,
              priorMetricValue: 0.05,
              deltaValue: 0.03,
              deltaStatus: 'CALCULATED',
            },
            {
              metricCode: 'CURRENT_RATIO',
              metricLabel: '流动比率',
              formula: '流动资产/流动负债',
              metricValue: 1.32,
              priorMetricValue: null,
              deltaValue: null,
              deltaStatus: 'MISSING_PRIOR_METRIC',
            },
          ],
        },
        {
          ...companyComparisonFixture.periods[0],
          period: {
            ...companyComparisonFixture.periods[0].period,
            fiscalYear: 2023,
            periodEndDate: '2023-12-31',
            periodId: 20231231,
          },
          priorPeriodId: 20221231,
          metrics: [
            {
              metricCode: 'REVENUE_GROWTH',
              metricLabel: '收入增长率',
              formula: '(本期收入-上期收入)/上期收入',
              metricValue: 0.12,
              priorMetricValue: 0.08,
              deltaValue: 0.04,
              deltaStatus: 'CALCULATED',
            },
          ],
        },
      ],
    })

    render(
      <MemoryRouter
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
        initialEntries={['/companies/1/analysis/compare']}
      >
        <Routes>
          <Route path="/companies/:companyId/analysis/compare" element={<ComparisonPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('趋势图表')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '趋势图：收入增长率' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '图表 + 表格' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByText('差值状态说明').length).toBeGreaterThan(0)

    await userEvent.click(screen.getByRole('button', { name: '只看图表' }))

    expect(screen.getByRole('button', { name: '只看图表' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText('差值状态说明')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: '流动比率' }))

    expect(screen.getByRole('img', { name: '趋势图：流动比率' })).toBeInTheDocument()
    expect(screen.getByText('图表只连接当前值已经生成的期间；无可比上期、上期指标缺失或当前期间未生成该指标，都会在下方逐期标记，不会被误画成连续趋势。')).toBeInTheDocument()
    expect(screen.getAllByText('未生成指标').length).toBeGreaterThan(0)

    await userEvent.click(screen.getByRole('button', { name: '只看表格' }))

    expect(screen.getByRole('button', { name: '只看表格' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('img', { name: '趋势图：流动比率' })).not.toBeInTheDocument()
    expect(screen.getAllByText('差值状态说明').length).toBeGreaterThan(0)
  })

  it('会汇总观察严重级别，并支持按期间查看观察项', async () => {
    getCompanyComparisonMock.mockResolvedValue({
      ...companyComparisonFixture,
      periods: [
        {
          ...companyComparisonFixture.periods[0],
          period: {
            ...companyComparisonFixture.periods[0].period,
            fiscalYear: 2021,
            periodEndDate: '2021-12-31',
            periodId: 20211231,
          },
          priorPeriodId: null,
          observations: [
            {
              severity: 'WARNING',
              observationCode: 'MARGIN_PRESSURE',
              message: '2021 年毛利率开始承压。',
              evidence: null,
            },
          ],
        },
        {
          ...companyComparisonFixture.periods[0],
          period: {
            ...companyComparisonFixture.periods[0].period,
            fiscalYear: 2022,
            periodEndDate: '2022-12-31',
            periodId: 20221231,
          },
          priorPeriodId: 20211231,
          observations: [],
        },
        {
          ...companyComparisonFixture.periods[0],
          period: {
            ...companyComparisonFixture.periods[0].period,
            fiscalYear: 2023,
            periodEndDate: '2023-12-31',
            periodId: 20231231,
          },
          priorPeriodId: 20221231,
          observations: [
            {
              severity: 'CRITICAL',
              observationCode: 'LIQUIDITY_STRESS',
              message: '2023 年短期偿债压力显著升高。',
              evidence: null,
            },
            {
              severity: 'INFO',
              observationCode: 'CASH_RECOVERY',
              message: '2023 年经营现金流恢复为正。',
              evidence: null,
            },
          ],
        },
      ],
    })

    render(
      <MemoryRouter
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
        initialEntries={['/companies/1/analysis/compare']}
      >
        <Routes>
          <Route path="/companies/:companyId/analysis/compare" element={<ComparisonPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('观察时间线')).toBeInTheDocument()

    const observationSection = screen
      .getByRole('heading', { name: '把不同期间的风险变化压缩成一眼可扫的概览' })
      .closest('section')

    expect(observationSection).not.toBeNull()

    const scopedSection = within(observationSection as HTMLElement)
    expect(scopedSection.getByText('观察总数')).toBeInTheDocument()
    expect(scopedSection.getByText('严重观察')).toBeInTheDocument()
    expect(scopedSection.getByText('警告观察')).toBeInTheDocument()
    expect(scopedSection.getByText('提示观察')).toBeInTheDocument()
    expect(scopedSection.getByRole('button', { name: /2021 年年度/ })).toBeInTheDocument()
    expect(scopedSection.getByRole('button', { name: /2022 年年度/ })).toBeInTheDocument()
    expect(scopedSection.getByRole('button', { name: /2023 年年度/ })).toBeInTheDocument()
    expect(scopedSection.getByRole('heading', { name: /2023 年年度 的观察项/ })).toBeInTheDocument()
    expect(scopedSection.getByText('2023 年短期偿债压力显著升高。')).toBeInTheDocument()
    expect(scopedSection.getByText('2023 年经营现金流恢复为正。')).toBeInTheDocument()

    await userEvent.click(scopedSection.getByRole('button', { name: /2022 年年度/ }))

    expect(scopedSection.getByRole('heading', { name: /2022 年年度 的观察项/ })).toBeInTheDocument()
    expect(scopedSection.getByText('2022 年年度 当前未返回观察项')).toBeInTheDocument()

    await userEvent.click(scopedSection.getByRole('button', { name: /2021 年年度/ }))

    expect(scopedSection.getByRole('heading', { name: /2021 年年度 的观察项/ })).toBeInTheDocument()
    expect(scopedSection.getByText('2021 年毛利率开始承压。')).toBeInTheDocument()
    expect(scopedSection.queryByText('2023 年短期偿债压力显著升高。')).not.toBeInTheDocument()
  })
})
