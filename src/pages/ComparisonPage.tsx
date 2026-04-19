import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { PageEmptyState } from '../components/PageEmptyState'
import { PageLoadingState } from '../components/PageLoadingState'
import { PageMessage } from '../components/PageMessage'
import { RequestErrorMessage } from '../components/RequestErrorMessage'
import {
  getCompanyComparison,
  normalizeRequestError,
  type RequestErrorInfo,
} from '../lib/api'
import {
  getAnalysisContextFocusPeriodId,
  getAnalysisContextFocusPeriodLabel,
  readAnalysisContext,
  saveAnalysisContext,
} from '../lib/analysisContext'
import {
  formatDate,
  formatDateTime,
  formatDeltaStatus,
  formatMetricDelta,
  formatMetricValue,
  formatObservationSeverity,
  formatPeriodLabel,
  prettyCode,
  severityTone,
} from '../lib/formatters'
import type {
  CompanyAnalysisComparisonView,
  DeltaStatus,
  MetricCode,
  ObservationSeverity,
  ObservationView,
  PeriodComparisonView,
} from '../types/api'

type MetricGroupDefinition = {
  codes: MetricCode[]
  description: string
  id: string
  title: string
}

type MetricGroup = MetricGroupDefinition & {
  metrics: PeriodComparisonView['metrics']
}

type TrendViewMode = 'both' | 'chart' | 'table'

type TrendMetricOption = {
  code: MetricCode
  formula: string
  groupId: string
  groupTitle: string
  label: string
}

type TrendMetricOptionGroup = {
  id: string
  options: TrendMetricOption[]
  title: string
}

type TrendPointStatus = DeltaStatus | 'MISSING_METRIC'

type TrendPoint = {
  formattedValue: string
  hasValue: boolean
  periodId: number
  periodLabel: string
  status: TrendPointStatus
  value: number | null
}

type ObservationPeriodSummary = {
  counts: Record<ObservationSeverity, number>
  highestSeverity: ObservationSeverity | null
  observationCount: number
  observations: ObservationView[]
  periodId: number
  periodLabel: string
}

const METRIC_GROUPS: MetricGroupDefinition[] = [
  {
    codes: ['REVENUE_GROWTH'],
    description: '先看收入规模是否还在增长，帮助快速判断业务扩张节奏。',
    id: 'growth',
    title: '成长性',
  },
  {
    codes: ['GROSS_MARGIN', 'OPERATING_MARGIN', 'NET_MARGIN', 'RETURN_ON_EQUITY'],
    description: '从毛利、经营利润、净利和股东回报四个角度看盈利质量。',
    id: 'profitability',
    title: '盈利能力',
  },
  {
    codes: ['DEBT_RATIO', 'CURRENT_RATIO'],
    description: '结合负债水平与流动性，判断偿债压力和短期周转能力。',
    id: 'solvency',
    title: '偿债与流动性',
  },
  {
    codes: ['OPERATING_CASH_FLOW_TO_NET_INCOME'],
    description: '重点看利润是否能转成现金，避免只看利润表结论。',
    id: 'cash-quality',
    title: '现金质量',
  },
]

const PERIOD_ID_PATTERN = /^\d+$/
const OBSERVATION_SEVERITY_ORDER: ObservationSeverity[] = ['CRITICAL', 'WARNING', 'INFO']
const TREND_VIEW_MODES: Array<{ description: string; id: TrendViewMode; title: string }> = [
  {
    description: '同时保留趋势图和表格，适合边看走势边核对明细。',
    id: 'both',
    title: '图表 + 表格',
  },
  {
    description: '只看趋势图，适合先快速判断变化方向。',
    id: 'chart',
    title: '只看图表',
  },
  {
    description: '只看表格，适合专注逐项核对数值和差值状态。',
    id: 'table',
    title: '只看表格',
  },
]

function sortPeriodViewsByEndDate(periods: CompanyAnalysisComparisonView['periods']) {
  return [...periods].sort((left, right) => left.period.periodEndDate.localeCompare(right.period.periodEndDate))
}

function groupMetrics(metrics: PeriodComparisonView['metrics']): MetricGroup[] {
  const groups = METRIC_GROUPS.map((group) => ({
    ...group,
    metrics: metrics.filter((metric) => group.codes.includes(metric.metricCode)),
  })).filter((group) => group.metrics.length > 0)

  const remainingMetrics = metrics.filter(
    (metric) => !METRIC_GROUPS.some((group) => group.codes.includes(metric.metricCode)),
  )

  if (remainingMetrics.length > 0) {
    groups.push({
      codes: [] as MetricCode[],
      description: '当前尚未归类到既定维度的指标会统一展示在这里。',
      id: 'other',
      metrics: remainingMetrics,
      title: '其他指标',
    })
  }

  return groups
}

function collectTrendMetricOptions(periods: CompanyAnalysisComparisonView['periods']) {
  const options = new Map<MetricCode, TrendMetricOption>()

  periods.forEach((periodView) => {
    groupMetrics(periodView.metrics).forEach((group) => {
      group.metrics.forEach((metric) => {
        if (options.has(metric.metricCode)) {
          return
        }

        options.set(metric.metricCode, {
          code: metric.metricCode,
          formula: metric.formula,
          groupId: group.id,
          groupTitle: group.title,
          label: metric.metricLabel,
        })
      })
    })
  })

  return [...options.values()]
}

function groupTrendMetricOptions(options: TrendMetricOption[]): TrendMetricOptionGroup[] {
  const groups = new Map<string, TrendMetricOptionGroup>()

  options.forEach((option) => {
    const currentGroup = groups.get(option.groupId)

    if (currentGroup) {
      currentGroup.options.push(option)
      return
    }

    groups.set(option.groupId, {
      id: option.groupId,
      options: [option],
      title: option.groupTitle,
    })
  })

  return [...groups.values()]
}

function buildTrendPoints(
  periods: CompanyAnalysisComparisonView['periods'],
  metricOption: TrendMetricOption,
): TrendPoint[] {
  return sortPeriodViewsByEndDate(periods)
    .map((periodView) => {
      const metric = periodView.metrics.find((item) => item.metricCode === metricOption.code)

      return {
        formattedValue: metric ? formatMetricValue(metric.metricCode, metric.metricValue) : '未生成指标',
        hasValue: metric !== undefined,
        periodId: periodView.period.periodId,
        periodLabel: formatPeriodLabel(
          periodView.period.fiscalYear,
          periodView.period.periodType,
          periodView.period.fiscalQuarter,
        ),
        status: metric?.deltaStatus ?? 'MISSING_METRIC',
        value: metric?.metricValue ?? null,
      }
    })
}

function formatTrendStatusLabel(status: TrendPointStatus) {
  if (status === 'MISSING_METRIC') {
    return '未生成指标'
  }

  return formatDeltaStatus(status)
}

function trendStatusChipClass(status: TrendPointStatus) {
  if (status === 'CALCULATED') {
    return 'chip chip--success'
  }

  if (status === 'MISSING_METRIC') {
    return 'chip'
  }

  return 'chip chip--info'
}

function buildTrendChartModel(points: TrendPoint[]) {
  const chartWidth = 760
  const chartHeight = 260
  const paddingX = 42
  const paddingY = 28
  const drawableWidth = chartWidth - paddingX * 2
  const drawableHeight = chartHeight - paddingY * 2
  const valuedPoints = points.filter((point) => point.value !== null)

  if (valuedPoints.length === 0) {
    return {
      chartHeight,
      chartWidth,
      lineSegments: [] as string[],
      plottedPoints: points.map((point, index) => ({
        ...point,
        x: paddingX + (points.length <= 1 ? drawableWidth / 2 : (drawableWidth / (points.length - 1)) * index),
        y: chartHeight - paddingY,
      })),
    }
  }

  const values = valuedPoints.map((point) => point.value as number)
  const minValue = Math.min(...values)
  const maxValue = Math.max(...values)
  const valueRange = maxValue - minValue || Math.max(Math.abs(maxValue), 1)

  const plottedPoints = points.map((point, index) => {
    const x = paddingX + (points.length <= 1 ? drawableWidth / 2 : (drawableWidth / (points.length - 1)) * index)

    if (point.value === null) {
      return {
        ...point,
        x,
        y: chartHeight - paddingY,
      }
    }

    const normalizedValue = (point.value - minValue) / valueRange

    return {
      ...point,
      x,
      y: chartHeight - paddingY - normalizedValue * drawableHeight,
    }
  })

  const lineSegments: string[] = []
  let currentSegment: string[] = []

  plottedPoints.forEach((point) => {
    if (!point.hasValue) {
      if (currentSegment.length > 1) {
        lineSegments.push(currentSegment.join(' '))
      }
      currentSegment = []
      return
    }

    currentSegment.push(`${point.x},${point.y}`)
  })

  if (currentSegment.length > 1) {
    lineSegments.push(currentSegment.join(' '))
  }

  return {
    chartHeight,
    chartWidth,
    lineSegments,
    plottedPoints,
  }
}

function countObservationsBySeverity(observations: ObservationView[]) {
  return observations.reduce(
    (summary, observation) => {
      summary[observation.severity] += 1
      return summary
    },
    {
      CRITICAL: 0,
      INFO: 0,
      WARNING: 0,
    } satisfies Record<ObservationSeverity, number>,
  )
}

function getHighestObservationSeverity(counts: Record<ObservationSeverity, number>) {
  return OBSERVATION_SEVERITY_ORDER.find((severity) => counts[severity] > 0) ?? null
}

function buildObservationPeriodSummaries(periods: CompanyAnalysisComparisonView['periods']): ObservationPeriodSummary[] {
  return sortPeriodViewsByEndDate(periods).map((periodView) => {
    const counts = countObservationsBySeverity(periodView.observations)

    return {
      counts,
      highestSeverity: getHighestObservationSeverity(counts),
      observationCount: periodView.observations.length,
      observations: periodView.observations,
      periodId: periodView.period.periodId,
      periodLabel: formatPeriodLabel(
        periodView.period.fiscalYear,
        periodView.period.periodType,
        periodView.period.fiscalQuarter,
      ),
    }
  })
}

function summarizeObservationTimeline(periodSummaries: ObservationPeriodSummary[]) {
  return periodSummaries.reduce(
    (summary, periodSummary) => {
      summary.totalObservations += periodSummary.observationCount
      summary.periodsWithObservations += periodSummary.observationCount > 0 ? 1 : 0
      summary.CRITICAL += periodSummary.counts.CRITICAL
      summary.WARNING += periodSummary.counts.WARNING
      summary.INFO += periodSummary.counts.INFO
      return summary
    },
    {
      CRITICAL: 0,
      INFO: 0,
      WARNING: 0,
      periodsWithObservations: 0,
      totalObservations: 0,
    },
  )
}

function formatHighestObservationSeverityLabel(severity: ObservationSeverity | null) {
  return severity ? `最高${formatObservationSeverity(severity)}` : '无观察项'
}

function formatPriorMetricValue(periodView: PeriodComparisonView, metric: PeriodComparisonView['metrics'][number]) {
  if (metric.priorMetricValue !== null) {
    return formatMetricValue(metric.metricCode, metric.priorMetricValue)
  }

  if (metric.deltaStatus === 'NO_PRIOR_PERIOD' || periodView.priorPeriodId === null) {
    return '无上期期间'
  }

  return '上期指标缺失'
}

function formatDeltaStatusHint(status: DeltaStatus) {
  if (status === 'CALCULATED') {
    return '本期与上期指标均可用，差值已经完成计算。'
  }

  if (status === 'NO_PRIOR_PERIOD') {
    return '当前期间之前没有已分析上期，因此暂时无法形成可比结果。'
  }

  return '存在上期期间，但上期该指标未生成，差值无法计算。'
}

function summarizeDeltaStatuses(periodView: PeriodComparisonView) {
  return periodView.metrics.reduce(
    (summary, metric) => {
      summary[metric.deltaStatus] += 1
      return summary
    },
    {
      CALCULATED: 0,
      MISSING_PRIOR_METRIC: 0,
      NO_PRIOR_PERIOD: 0,
    } satisfies Record<DeltaStatus, number>,
  )
}

export function ComparisonPage() {
  const params = useParams<{ companyId: string }>()
  const [searchParams] = useSearchParams()
  const [comparison, setComparison] = useState<CompanyAnalysisComparisonView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<RequestErrorInfo | null>(null)
  const [analysisContext, setAnalysisContext] = useState(() => readAnalysisContext())
  const [selectedTrendMetricCode, setSelectedTrendMetricCode] = useState<MetricCode | null>(null)
  const [selectedTrendViewMode, setSelectedTrendViewMode] = useState<TrendViewMode>('both')
  const [selectedObservationPeriodId, setSelectedObservationPeriodId] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false

    async function loadComparison() {
      setLoading(true)
      setError(null)

      try {
        const response = await getCompanyComparison(params.companyId!)
        if (!cancelled) {
          setAnalysisContext(
            saveAnalysisContext({
              companyId: response.company.companyId,
              companyName: response.company.name,
              externalCode: response.company.externalCode ?? undefined,
              lastViewedAt: new Date().toISOString(),
              lastView: 'comparison',
            }),
          )
          setComparison(response)
        }
      } catch (caughtError) {
        if (!cancelled) {
          setError(normalizeRequestError(caughtError, '无法加载公司多期对比数据。'))
          setComparison(null)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadComparison()

    return () => {
      cancelled = true
    }
  }, [params.companyId])

  useEffect(() => {
    if (!comparison) {
      return
    }

    setSelectedTrendViewMode('both')
  }, [comparison])

  useEffect(() => {
    if (!comparison) {
      setSelectedTrendMetricCode(null)
      return
    }

    const nextTrendMetricOptions = collectTrendMetricOptions(comparison.periods)

    if (nextTrendMetricOptions.length === 0) {
      setSelectedTrendMetricCode(null)
      return
    }

    setSelectedTrendMetricCode((current) =>
      current && nextTrendMetricOptions.some((option) => option.code === current)
        ? current
        : nextTrendMetricOptions[0].code,
    )
  }, [comparison])

  useEffect(() => {
    if (!comparison) {
      setSelectedObservationPeriodId(null)
      return
    }

    const sortedPeriods = sortPeriodViewsByEndDate(comparison.periods)
    const focusPeriodIdFromQuery = searchParams.get('fromPeriodId')?.trim() ?? ''
    const normalizedFocusPeriodId =
      PERIOD_ID_PATTERN.test(focusPeriodIdFromQuery) ? Number(focusPeriodIdFromQuery) : null
    const currentComparisonContext =
      analysisContext.current?.companyId === comparison.company.companyId ? analysisContext.current : null
    const fallbackFocusPeriodId = getAnalysisContextFocusPeriodId(currentComparisonContext)
    const latestPeriodWithObservations =
      [...sortedPeriods].reverse().find((periodView) => periodView.observations.length > 0)?.period.periodId ?? null
    const defaultObservationPeriodId =
      (normalizedFocusPeriodId !== null &&
      sortedPeriods.some((periodView) => periodView.period.periodId === normalizedFocusPeriodId)
        ? normalizedFocusPeriodId
        : null) ??
      (fallbackFocusPeriodId !== undefined &&
      sortedPeriods.some((periodView) => periodView.period.periodId === fallbackFocusPeriodId)
        ? fallbackFocusPeriodId
        : null) ??
      latestPeriodWithObservations ??
      sortedPeriods[sortedPeriods.length - 1]?.period.periodId ??
      null

    setSelectedObservationPeriodId((current) =>
      current !== null && sortedPeriods.some((periodView) => periodView.period.periodId === current)
        ? current
        : defaultObservationPeriodId,
    )
  }, [analysisContext, comparison, searchParams])

  if (loading) {
    return (
      <PageLoadingState
        description="正在读取多期间指标变化和观察项结果，请稍候。"
        title="正在加载多期对比"
      />
    )
  }

  if (error) {
    return <RequestErrorMessage error={error} />
  }

  if (!comparison) {
    return (
      <PageEmptyState
        description="当前公司没有返回可展示的多期对比数据，请先确认已导入多个期间并完成分析。"
        title="当前公司暂无多期对比数据"
        actions={
          <Link className="button button--secondary" to="/companies">
            返回公司工作台
          </Link>
        }
      />
    )
  }

  const totalMetricCount = comparison.periods.reduce((count, periodView) => count + periodView.metrics.length, 0)
  const totalObservationCount = comparison.periods.reduce(
    (count, periodView) => count + periodView.observations.length,
    0,
  )
  const currentContext =
    analysisContext.current?.companyId === comparison.company.companyId ? analysisContext.current : null
  const focusPeriodIdFromQuery = searchParams.get('fromPeriodId')?.trim() ?? ''
  const normalizedFocusPeriodId =
    PERIOD_ID_PATTERN.test(focusPeriodIdFromQuery) ? Number(focusPeriodIdFromQuery) : null
  const focusPeriodFromQuery =
    normalizedFocusPeriodId !== null
      ? comparison.periods.find((periodView) => periodView.period.periodId === normalizedFocusPeriodId) ?? null
      : null
  const fallbackFocusPeriodId = getAnalysisContextFocusPeriodId(currentContext)
  const fallbackFocusPeriod =
    fallbackFocusPeriodId !== undefined
      ? comparison.periods.find((periodView) => periodView.period.periodId === fallbackFocusPeriodId) ?? null
      : null
  const focusedPeriod = focusPeriodFromQuery ?? fallbackFocusPeriod
  const focusedPeriodId = focusedPeriod?.period.periodId ?? fallbackFocusPeriodId
  const focusedPeriodLabel = focusedPeriod
    ? formatPeriodLabel(
        focusedPeriod.period.fiscalYear,
        focusedPeriod.period.periodType,
        focusedPeriod.period.fiscalQuarter,
      )
    : getAnalysisContextFocusPeriodLabel(currentContext)
  const focusedAnalysisPath =
    focusedPeriodId !== undefined ? `/companies/${comparison.company.companyId}/analysis/${focusedPeriodId}` : null
  const trendMetricOptions = collectTrendMetricOptions(comparison.periods)
  const groupedTrendMetricOptions = groupTrendMetricOptions(trendMetricOptions)
  const selectedTrendMetricOption =
    trendMetricOptions.find((option) => option.code === selectedTrendMetricCode) ?? trendMetricOptions[0] ?? null
  const trendPoints = selectedTrendMetricOption ? buildTrendPoints(comparison.periods, selectedTrendMetricOption) : []
  const trendChartModel = buildTrendChartModel(trendPoints)
  const hasMissingTrendMetric = trendPoints.some((point) => point.status === 'MISSING_METRIC')
  const hasNoPriorTrend = trendPoints.some((point) => point.status === 'NO_PRIOR_PERIOD')
  const hasMissingPriorMetricTrend = trendPoints.some((point) => point.status === 'MISSING_PRIOR_METRIC')
  const observationPeriodSummaries = buildObservationPeriodSummaries(comparison.periods)
  const observationTimelineSummary = summarizeObservationTimeline(observationPeriodSummaries)
  const selectedObservationPeriod =
    observationPeriodSummaries.find((periodSummary) => periodSummary.periodId === selectedObservationPeriodId) ??
    observationPeriodSummaries[observationPeriodSummaries.length - 1] ??
    null

  return (
    <div className="stack">
      <section className="hero">
        <div className="hero__headline">
          <p className="eyebrow">多期对比</p>
          <h1>{comparison.company.name}</h1>
          <p>
            公司 ID <code>{comparison.company.companyId}</code>
            {comparison.company.externalCode ? (
              <>
                {' '}· 外部代码 <code>{comparison.company.externalCode}</code>
              </>
            ) : null}
          </p>

          <div className="inline-actions spacer-top">
            <Link className="button button--secondary" to={`/companies/${comparison.company.companyId}`}>
              返回公司工作台
            </Link>
          </div>
        </div>

        <div className="hero__aside">
          <div className="surface surface--accent">
            <p className="eyebrow">覆盖范围</p>
            <div className="spot-number">{comparison.periods.length}</div>
            <p>个期间已纳入当前对比结果。</p>
          </div>
          <div className="surface surface--soft">
            <p className="eyebrow">对比概览</p>
            <div className="chip-row spacer-top">
              <span className="chip chip--success">指标 {totalMetricCount}</span>
              <span className="chip chip--info">观察 {totalObservationCount}</span>
              <span className="chip">{METRIC_GROUPS.length} 个指标维度</span>
            </div>
            <p className="spacer-top">当前页面会按成长性、盈利能力、偿债与流动性、现金质量重新组织指标，帮助你先看主题，再看数值。</p>
          </div>
        </div>
      </section>

      {focusedAnalysisPath && focusedPeriodLabel ? (
        <PageMessage
          actions={
            <>
              <Link className="button" to={focusedAnalysisPath}>
                返回当前单期分析
              </Link>
              <Link className="button button--secondary" to={`/companies/${comparison.company.companyId}`}>
                返回公司工作台
              </Link>
            </>
          }
          description={`当前对比页以 ${focusedPeriodLabel} 为参考入口。你可以随时回到该期间的单期分析，或返回公司工作台继续切换其他期间。`}
          title="已恢复当前分析上下文"
          tone="info"
        />
      ) : null}

      <section className="surface">
        <div className="section-header">
          <div>
            <p className="eyebrow">趋势图表</p>
            <h2>把多期指标变化切成更容易扫读的走势视图</h2>
            <p>图表只消费当前 comparison 响应里的现有指标值，不会额外计算新的业务字段。</p>
          </div>
        </div>

        <div className="stack">
          <div className="analysis-focus-panel">
            <div className="mini-label">视图模式</div>
            <div className="chip-row spacer-top">
              {TREND_VIEW_MODES.map((mode) => (
                <button
                  aria-pressed={selectedTrendViewMode === mode.id}
                  className={`chip-button ${selectedTrendViewMode === mode.id ? 'chip-button--active' : ''}`}
                  key={mode.id}
                  onClick={() => setSelectedTrendViewMode(mode.id)}
                  type="button"
                >
                  {mode.title}
                </button>
              ))}
            </div>
            <p className="hint spacer-top">
              {TREND_VIEW_MODES.find((mode) => mode.id === selectedTrendViewMode)?.description}
            </p>
          </div>

          {trendMetricOptions.length > 0 ? (
            <>
              <div className="analysis-focus-panel">
                <div className="mini-label">趋势指标</div>
                <div className="stack spacer-top">
                  {groupedTrendMetricOptions.map((group) => (
                    <div key={group.id}>
                      <div className="mini-label">{group.title}</div>
                      <div className="chip-row spacer-top">
                        {group.options.map((option) => (
                          <button
                            aria-pressed={selectedTrendMetricOption?.code === option.code}
                            className={`chip-button ${selectedTrendMetricOption?.code === option.code ? 'chip-button--active' : ''}`}
                            key={option.code}
                            onClick={() => setSelectedTrendMetricCode(option.code)}
                            type="button"
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {selectedTrendViewMode !== 'table' && selectedTrendMetricOption ? (
                <article className="comparison-trend-panel">
                  <div className="split-header">
                    <div>
                      <h3>{selectedTrendMetricOption.label}</h3>
                      <p className="hint spacer-top">{selectedTrendMetricOption.formula}</p>
                    </div>
                    <span className="badge">{selectedTrendMetricOption.groupTitle}</span>
                  </div>

                  <div className="trend-chart-frame spacer-top">
                    <div className="trend-chart-axis">
                      <span>
                        {trendPoints.filter((point) => point.hasValue).length > 0
                          ? '走势区间已按当前指标值自动缩放'
                          : '当前所选指标暂无可绘制数据'}
                      </span>
                      <span>{trendPoints.length} 个期间</span>
                    </div>
                    <svg
                      aria-label={`趋势图：${selectedTrendMetricOption.label}`}
                      className="trend-chart-svg"
                      role="img"
                      viewBox={`0 0 ${trendChartModel.chartWidth} ${trendChartModel.chartHeight}`}
                    >
                      <line
                        className="trend-chart-grid"
                        x1="42"
                        x2={trendChartModel.chartWidth - 42}
                        y1="28"
                        y2="28"
                      />
                      <line
                        className="trend-chart-grid"
                        x1="42"
                        x2={trendChartModel.chartWidth - 42}
                        y1={trendChartModel.chartHeight / 2}
                        y2={trendChartModel.chartHeight / 2}
                      />
                      <line
                        className="trend-chart-grid"
                        x1="42"
                        x2={trendChartModel.chartWidth - 42}
                        y1={trendChartModel.chartHeight - 28}
                        y2={trendChartModel.chartHeight - 28}
                      />
                      {trendChartModel.lineSegments.map((segment) => (
                        <polyline className="trend-chart-line" fill="none" key={segment} points={segment} />
                      ))}
                      {trendChartModel.plottedPoints.map((point) => (
                        <g key={point.periodId}>
                          <circle
                            className={point.hasValue ? 'trend-chart-point' : 'trend-chart-point trend-chart-point--missing'}
                            cx={point.x}
                            cy={point.y}
                            r={point.hasValue ? 6 : 5}
                          />
                          <text className="trend-chart-label" textAnchor="middle" x={point.x} y={trendChartModel.chartHeight - 8}>
                            {point.periodLabel}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </div>

                  <PageMessage
                    description={
                      hasMissingTrendMetric || hasNoPriorTrend || hasMissingPriorMetricTrend
                        ? '图表只连接当前值已经生成的期间；无可比上期、上期指标缺失或当前期间未生成该指标，都会在下方逐期标记，不会被误画成连续趋势。'
                        : '当前所选指标在已返回期间里都具备可展示值，适合直接结合走势判断变化方向。'
                    }
                    title="图表解释"
                    tone="info"
                  />

                  <div className="trend-period-strip spacer-top">
                    {trendPoints.map((point) => (
                      <article className="trend-period-card" key={point.periodId}>
                        <div className="mini-label">{point.periodLabel}</div>
                        <strong>{point.formattedValue}</strong>
                        <div className="chip-row spacer-top">
                          <span className={trendStatusChipClass(point.status)}>{formatTrendStatusLabel(point.status)}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                </article>
              ) : null}
            </>
          ) : (
            <PageEmptyState
              align="left"
              description="当前对比响应中没有任何指标结果，因此暂时无法切换到趋势图表视图。"
              title="当前暂无趋势图表数据"
            />
          )}
        </div>
      </section>

      <section className="surface">
        <div className="section-header">
          <div>
            <p className="eyebrow">观察时间线</p>
            <h2>把不同期间的风险变化压缩成一眼可扫的概览</h2>
            <p>当前概览直接复用 comparison 响应里的 observations，并优先跟随当前分析上下文锁定对应期间。</p>
          </div>
        </div>

        <div className="cards-grid spacer-top">
          <article className="stat-card">
            <div className="stat-card__label">观察总数</div>
            <div className="stat-card__value">{observationTimelineSummary.totalObservations}</div>
          </article>
          <article className="stat-card">
            <div className="stat-card__label">严重观察</div>
            <div className="stat-card__value">{observationTimelineSummary.CRITICAL}</div>
          </article>
          <article className="stat-card">
            <div className="stat-card__label">警告观察</div>
            <div className="stat-card__value">{observationTimelineSummary.WARNING}</div>
          </article>
          <article className="stat-card">
            <div className="stat-card__label">提示观察</div>
            <div className="stat-card__value">{observationTimelineSummary.INFO}</div>
          </article>
          <article className="stat-card">
            <div className="stat-card__label">有观察项期间</div>
            <div className="stat-card__value">{observationTimelineSummary.periodsWithObservations}</div>
          </article>
        </div>

        {observationPeriodSummaries.length > 0 ? (
          <div className="stack spacer-top">
            <div className="observation-timeline-strip">
              {observationPeriodSummaries.map((periodSummary) => (
                <button
                  aria-label={`查看 ${periodSummary.periodLabel} 的观察项，共 ${periodSummary.observationCount} 条`}
                  aria-pressed={selectedObservationPeriod?.periodId === periodSummary.periodId}
                  className={`observation-timeline-button ${selectedObservationPeriod?.periodId === periodSummary.periodId ? 'observation-timeline-button--active' : ''}`}
                  key={periodSummary.periodId}
                  onClick={() => setSelectedObservationPeriodId(periodSummary.periodId)}
                  type="button"
                >
                  <div className="split-header">
                    <strong>{periodSummary.periodLabel}</strong>
                    <span className={periodSummary.highestSeverity ? severityTone(periodSummary.highestSeverity) : 'chip'}>
                      {formatHighestObservationSeverityLabel(periodSummary.highestSeverity)}
                    </span>
                  </div>

                  <div className="observation-severity-summary">
                    <span className="chip">观察 {periodSummary.observationCount}</span>
                    <span className="chip chip--danger">严重 {periodSummary.counts.CRITICAL}</span>
                    <span className="chip chip--info">警告 {periodSummary.counts.WARNING}</span>
                    <span className="chip">提示 {periodSummary.counts.INFO}</span>
                  </div>
                </button>
              ))}
            </div>

            {selectedObservationPeriod ? (
              <article className="observation-detail-panel">
                <div className="split-header">
                  <div>
                    <h3>{selectedObservationPeriod.periodLabel} 的观察项</h3>
                    <p className="hint spacer-top">
                      {selectedObservationPeriod.observationCount > 0
                        ? `当前期间共返回 ${selectedObservationPeriod.observationCount} 条观察项，最高严重级别为${formatHighestObservationSeverityLabel(selectedObservationPeriod.highestSeverity)}。`
                        : '当前期间没有返回观察项，可以切换到其他期间继续查看风险变化。'}
                    </p>
                  </div>
                  <span className={selectedObservationPeriod.highestSeverity ? severityTone(selectedObservationPeriod.highestSeverity) : 'chip'}>
                    {formatHighestObservationSeverityLabel(selectedObservationPeriod.highestSeverity)}
                  </span>
                </div>

                {selectedObservationPeriod.observationCount > 0 ? (
                  <ul className="observation-list spacer-top">
                    {selectedObservationPeriod.observations.map((observation) => (
                      <li
                        className="observation-card"
                        key={`${selectedObservationPeriod.periodId}-${observation.observationCode}`}
                      >
                        <div className="split-header">
                          <strong>{prettyCode(observation.observationCode)}</strong>
                          <span className={severityTone(observation.severity)}>
                            {formatObservationSeverity(observation.severity)}
                          </span>
                        </div>
                        <p className="hint">{observation.message}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <PageEmptyState
                    align="left"
                    description="当前期间没有额外风险提示，你可以继续切换其他期间，或结合趋势图表与指标表格一起判断变化。"
                    title={`${selectedObservationPeriod.periodLabel} 当前未返回观察项`}
                  />
                )}
              </article>
            ) : null}
          </div>
        ) : (
          <PageEmptyState
            align="left"
            description="当前 comparison 响应没有返回任何观察项，因此暂时无法生成时间线概览。"
            title="当前暂无可展示的观察结果"
          />
        )}
      </section>

      {selectedTrendViewMode !== 'chart' ? (
        <section className="stack">
        {comparison.periods.length > 0 ? (
          comparison.periods.map((periodView) => (
            <article className="surface" key={periodView.period.periodId}>
              <div className="section-header">
                <div>
                  <p className="eyebrow">期间</p>
                  <h2>
                    {formatPeriodLabel(
                      periodView.period.fiscalYear,
                      periodView.period.periodType,
                      periodView.period.fiscalQuarter,
                    )}
                  </h2>
                  <p>
                    期间 ID <code>{periodView.period.periodId}</code> · 截止日期 {formatDate(periodView.period.periodEndDate)}
                  </p>
                </div>

                <div className="badge-row">
                  <span className="badge">上期期间 ID：{periodView.priorPeriodId ?? '无'}</span>
                  <span className="badge">分析任务 #{periodView.analysisRun.analysisRunId}</span>
                  <span className="badge">{formatDateTime(periodView.analysisRun.createdAt)}</span>
                </div>
              </div>

              <div className="cards-grid spacer-top">
                {(() => {
                  const statusSummary = summarizeDeltaStatuses(periodView)

                  return (
                    <>
                      <article className="stat-card">
                        <div className="stat-card__label">可直接比较</div>
                        <div className="stat-card__value">{statusSummary.CALCULATED}</div>
                      </article>
                      <article className="stat-card">
                        <div className="stat-card__label">无可比上期</div>
                        <div className="stat-card__value">{statusSummary.NO_PRIOR_PERIOD}</div>
                      </article>
                      <article className="stat-card">
                        <div className="stat-card__label">上期指标缺失</div>
                        <div className="stat-card__value">{statusSummary.MISSING_PRIOR_METRIC}</div>
                      </article>
                    </>
                  )
                })()}
              </div>

              <PageMessage
                description={
                  periodView.priorPeriodId === null
                    ? '当前期间没有上期期间，因此所有差值都会明确标记为“无可比上期”，避免和“上期指标缺失”混淆。'
                    : '如果某项指标存在上期期间但缺少上期指标值，页面会明确标记为“上期指标缺失”，不会与“无可比上期”混淆。'
                }
                title="差值状态说明"
                tone="info"
              />

              <div className="stack spacer-top">
                {groupMetrics(periodView.metrics).map((group) => (
                  <article className="analysis-subsection" key={`${periodView.period.periodId}-${group.id}`}>
                    <div className="split-header">
                      <div>
                        <h3>{group.title}</h3>
                        <p className="hint spacer-top">{group.description}</p>
                      </div>
                      <span className="badge">{group.metrics.length} 项指标</span>
                    </div>

                    <div className="table-wrap spacer-top">
                      <table>
                        <thead>
                          <tr>
                            <th>指标</th>
                            <th>当前期间</th>
                            <th>上期期间</th>
                            <th>差值</th>
                            <th>对比状态</th>
                          </tr>
                        </thead>
                        <tbody>
                          {group.metrics.map((metric) => (
                            <tr key={`${periodView.period.periodId}-${metric.metricCode}`}>
                              <td>
                                <strong>{metric.metricLabel}</strong>
                                <div className="hint">{prettyCode(metric.metricCode)}</div>
                                <div className="hint">{metric.formula}</div>
                              </td>
                              <td>{formatMetricValue(metric.metricCode, metric.metricValue)}</td>
                              <td>{formatPriorMetricValue(periodView, metric)}</td>
                              <td>{formatMetricDelta(metric.metricCode, metric.deltaValue, metric.deltaStatus)}</td>
                              <td className="comparison-status-cell">
                                <strong>{formatDeltaStatus(metric.deltaStatus)}</strong>
                                <div className="hint">{formatDeltaStatusHint(metric.deltaStatus)}</div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </article>
                ))}
              </div>

              <div className="spacer-top">
                <h3>观察项</h3>
                {periodView.observations.length > 0 ? (
                  <ul className="observation-list">
                    {periodView.observations.map((observation) => (
                      <li className="observation-card" key={`${periodView.period.periodId}-${observation.observationCode}`}>
                        <div className="split-header">
                          <strong>{prettyCode(observation.observationCode)}</strong>
                          <span className={severityTone(observation.severity)}>
                            {formatObservationSeverity(observation.severity)}
                          </span>
                        </div>
                        <p className="hint">{observation.message}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <PageEmptyState
                    align="left"
                    description="当前期间没有返回额外观察项，可以把重点放在指标变化和差值状态上。"
                    title="当前期间未返回观察项"
                  />
                )}
              </div>
            </article>
          ))
        ) : (
          <PageEmptyState
            description="后端没有返回任何期间对比结果，请先确认该公司已经导入多个期间。"
            title="当前公司暂无可展示的对比期间"
          />
        )}
        </section>
      ) : null}
    </div>
  )
}
