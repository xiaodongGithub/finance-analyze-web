import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageEmptyState } from '../components/PageEmptyState'
import { PageLoadingState } from '../components/PageLoadingState'
import { PageMessage } from '../components/PageMessage'
import { RequestErrorMessage } from '../components/RequestErrorMessage'
import {
  getCompanyPeriodAnalysis,
  normalizeRequestError,
  type RequestErrorInfo,
} from '../lib/api'
import { saveAnalysisContext } from '../lib/analysisContext'
import {
  formatAmount,
  formatCompactNumber,
  formatDate,
  formatDateTime,
  formatMetricValue,
  formatObservationSeverity,
  formatPeriodLabel,
  formatStatementType,
  prettyCode,
  severityTone,
} from '../lib/formatters'
import type { CompanyPeriodAnalysisView, MetricCode, StatementType } from '../types/api'

const OBSERVATION_SEVERITY_RANK = {
  CRITICAL: 3,
  INFO: 1,
  WARNING: 2,
} as const

const STATEMENT_TYPE_ORDER = ['INCOME_STATEMENT', 'BALANCE_SHEET', 'CASH_FLOW_STATEMENT'] as const
type MetricBaseGroupId = 'growth' | 'profitability' | 'solvency' | 'return-cash'
type MetricFocusId = 'all' | MetricBaseGroupId | 'other'
type FactStatementFilterId = 'ALL' | StatementType

interface MetricGroupDefinition {
  codes: MetricCode[]
  description: string
  id: MetricBaseGroupId
  title: string
}

interface MetricGroup {
  codes: MetricCode[]
  description: string
  id: Exclude<MetricFocusId, 'all'>
  metrics: CompanyPeriodAnalysisView['metrics']
  title: string
}

interface MetricFocusOption {
  count: number
  id: MetricFocusId
  title: string
}

interface FactFilterOption {
  count: number
  id: FactStatementFilterId
  title: string
}

const METRIC_GROUPS: MetricGroupDefinition[] = [
  {
    codes: ['REVENUE_GROWTH'] as MetricCode[],
    description: '先聚焦收入规模和增长节奏，适合快速判断业务扩张是否仍在延续。',
    id: 'growth',
    title: '成长性',
  },
  {
    codes: ['GROSS_MARGIN', 'OPERATING_MARGIN', 'NET_MARGIN'] as MetricCode[],
    description: '把毛利、经营利润和净利润放在一起看，方便快速判断盈利质量。',
    id: 'profitability',
    title: '盈利能力',
  },
  {
    codes: ['DEBT_RATIO', 'CURRENT_RATIO'] as MetricCode[],
    description: '优先看负债压力和短期流动性，帮助快速判断稳健程度。',
    id: 'solvency',
    title: '偿债与流动性',
  },
  {
    codes: ['RETURN_ON_EQUITY', 'OPERATING_CASH_FLOW_TO_NET_INCOME'] as MetricCode[],
    description: '把股东回报和现金转化效率放在一起，更容易判断利润质量。',
    id: 'return-cash',
    title: '回报与现金质量',
  },
]

const OBSERVATION_EVIDENCE_LABELS: Record<string, string> = {
  currentValue: '当前值',
  formula: '公式',
  lineItemCode: '科目编码',
  metricCode: '指标编码',
  periodId: '期间 ID',
  priorValue: '上期值',
  reason: '原因',
  ruleVersion: '规则版本',
  threshold: '阈值',
}

const evidenceNumberFormatter = new Intl.NumberFormat('zh-CN', {
  maximumFractionDigits: 2,
})

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function formatEvidenceValue(value: unknown): string {
  if (typeof value === 'number') {
    return Number.isInteger(value) ? formatCompactNumber(value) : evidenceNumberFormatter.format(value)
  }

  if (typeof value === 'boolean') {
    return value ? '是' : '否'
  }

  if (typeof value === 'string') {
    return value
  }

  if (value === null || value === undefined) {
    return '—'
  }

  if (Array.isArray(value)) {
    const allPrimitive = value.every(
      (item) =>
        item === null ||
        item === undefined ||
        typeof item === 'string' ||
        typeof item === 'number' ||
        typeof item === 'boolean',
    )

    return allPrimitive
      ? value.map((item) => formatEvidenceValue(item)).join('、')
      : `${formatCompactNumber(value.length)} 项`
  }

  if (isPlainObject(value)) {
    return `${formatCompactNumber(Object.keys(value).length)} 个字段`
  }

  return String(value)
}

function summarizeObservationEvidence(evidence: unknown) {
  if (evidence === null || evidence === undefined) {
    return {
      entries: [] as Array<{ key: string; label: string; value: string }>,
      showRawJson: false,
    }
  }

  if (isPlainObject(evidence)) {
    const entries = Object.entries(evidence).map(([key, value]) => ({
      key,
      label: OBSERVATION_EVIDENCE_LABELS[key] ?? prettyCode(key),
      value: formatEvidenceValue(value),
    }))

    return {
      entries,
      showRawJson: Object.values(evidence).some((value) => isPlainObject(value) || Array.isArray(value)),
    }
  }

  if (Array.isArray(evidence)) {
    return {
      entries: [
        {
          key: 'items',
          label: '证据项',
          value: formatEvidenceValue(evidence),
        },
      ],
      showRawJson: evidence.some((item) => isPlainObject(item) || Array.isArray(item)),
    }
  }

  return {
    entries: [
      {
        key: 'value',
        label: '证据值',
        value: formatEvidenceValue(evidence),
      },
    ],
    showRawJson: false,
  }
}

function groupFactsByStatement(facts: CompanyPeriodAnalysisView['factsSummary']['facts']) {
  const grouped = new Map<string, CompanyPeriodAnalysisView['factsSummary']['facts']>()

  facts.forEach((fact) => {
    const current = grouped.get(fact.statementType) ?? []
    current.push(fact)
    grouped.set(fact.statementType, current)
  })

  return [...grouped.entries()]
    .sort(([left], [right]) => {
      const leftIndex = STATEMENT_TYPE_ORDER.indexOf(left as (typeof STATEMENT_TYPE_ORDER)[number])
      const rightIndex = STATEMENT_TYPE_ORDER.indexOf(right as (typeof STATEMENT_TYPE_ORDER)[number])

      if (leftIndex === -1 && rightIndex === -1) {
        return left.localeCompare(right)
      }

      if (leftIndex === -1) {
        return 1
      }

      if (rightIndex === -1) {
        return -1
      }

      return leftIndex - rightIndex
    })
    .map(([statementType, statementFacts]) => ({
      facts: statementFacts,
      statementType,
    }))
}

function groupMetrics(metrics: CompanyPeriodAnalysisView['metrics']) {
  const groups: MetricGroup[] = METRIC_GROUPS.map((group) => ({
    ...group,
    metrics: metrics.filter((metric) => group.codes.includes(metric.metricCode)),
  })).filter((group) => group.metrics.length > 0)

  const remainingMetrics = metrics.filter(
    (metric) => !METRIC_GROUPS.some((group) => group.codes.includes(metric.metricCode)),
  )

  if (remainingMetrics.length > 0) {
    groups.push({
      codes: [] as MetricCode[],
      description: '当前尚未归类到既定主题的指标会集中展示在这里，便于后续继续扩展。',
      id: 'other',
      metrics: remainingMetrics,
      title: '其他指标',
    })
  }

  return groups
}

function getHighestObservationSeverity(observations: CompanyPeriodAnalysisView['observations']) {
  if (observations.length === 0) {
    return null
  }

  return observations.reduce((highest, current) =>
    OBSERVATION_SEVERITY_RANK[current.severity] > OBSERVATION_SEVERITY_RANK[highest.severity]
      ? current
      : highest,
  )
}

export function AnalysisPage() {
  const params = useParams<{ companyId: string; periodId: string }>()
  const [analysis, setAnalysis] = useState<CompanyPeriodAnalysisView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<RequestErrorInfo | null>(null)
  const [selectedMetricFocus, setSelectedMetricFocus] = useState<MetricFocusId>('all')
  const [selectedFactStatement, setSelectedFactStatement] = useState<FactStatementFilterId>('ALL')

  useEffect(() => {
    setSelectedMetricFocus('all')
    setSelectedFactStatement('ALL')
  }, [params.companyId, params.periodId])

  useEffect(() => {
    let cancelled = false

    async function loadAnalysis() {
      setLoading(true)
      setError(null)

      try {
        const response = await getCompanyPeriodAnalysis(params.companyId!, params.periodId!)
        if (!cancelled) {
          saveAnalysisContext({
            analysisPeriodId: response.period.periodId,
            analysisPeriodLabel: formatPeriodLabel(
              response.period.fiscalYear,
              response.period.periodType,
              response.period.fiscalQuarter,
            ),
            companyId: response.company.companyId,
            companyName: response.company.name,
            externalCode: response.company.externalCode ?? undefined,
            lastViewedAt: new Date().toISOString(),
            lastView: 'analysis',
          })
          setAnalysis(response)
        }
      } catch (caughtError) {
        if (!cancelled) {
          setError(normalizeRequestError(caughtError, '无法加载单期分析数据。'))
          setAnalysis(null)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadAnalysis()

    return () => {
      cancelled = true
    }
  }, [params.companyId, params.periodId])

  if (loading) {
    return (
      <PageLoadingState
        description="正在加载指标、观察项、事实摘要和分析任务元数据。"
        title="正在加载单期分析"
      />
    )
  }

  if (error) {
    return <RequestErrorMessage error={error} />
  }

  if (!analysis) {
    return (
      <PageEmptyState
        description="后端没有返回可展示的分析结果，请确认该公司期间已完成导入和分析。"
        title="当前期间暂无分析数据"
        actions={
          <Link className="button button--secondary" to="/companies">
            返回公司工作台
          </Link>
        }
      />
    )
  }

  const highestSeverityObservation = getHighestObservationSeverity(analysis.observations)
  const factsByStatement = groupFactsByStatement(analysis.factsSummary.facts)
  const metricGroups = groupMetrics(analysis.metrics)
  const metricFocusOptions: MetricFocusOption[] = [
    {
      count: analysis.metrics.length,
      id: 'all',
      title: '全部指标',
    },
    ...metricGroups.map((group) => ({
      count: group.metrics.length,
      id: group.id,
      title: group.title,
    })),
  ]
  const visibleMetricGroups =
    selectedMetricFocus === 'all'
      ? metricGroups
      : metricGroups.filter((group) => group.id === selectedMetricFocus)
  const focusedMetricGroup =
    selectedMetricFocus === 'all' ? null : metricGroups.find((group) => group.id === selectedMetricFocus) ?? null
  const factFilterOptions: FactFilterOption[] = [
    {
      count: analysis.factsSummary.facts.length,
      id: 'ALL',
      title: '全部报表',
    },
    ...factsByStatement.map((group) => ({
      count: group.facts.length,
      id: group.statementType as FactStatementFilterId,
      title: formatStatementType(group.statementType),
    })),
  ]
  const visibleFactGroups =
    selectedFactStatement === 'ALL'
      ? factsByStatement
      : factsByStatement.filter((group) => group.statementType === selectedFactStatement)

  return (
    <div className="stack">
      <section className="hero">
        <div className="hero__headline">
          <p className="eyebrow">单期分析</p>
          <h1>{analysis.company.name}</h1>
          <p>
            公司 ID <code>{analysis.company.companyId}</code>
            {analysis.company.externalCode ? (
              <>
                {' '}· 外部代码 <code>{analysis.company.externalCode}</code>
              </>
            ) : null}
          </p>
          <p>
            {formatPeriodLabel(
              analysis.period.fiscalYear,
              analysis.period.periodType,
              analysis.period.fiscalQuarter,
            )}{' '}
            · 期间 ID <code>{analysis.period.periodId}</code> · 截止日期 {formatDate(analysis.period.periodEndDate)}
          </p>

          <div className="inline-actions spacer-top">
            <Link className="button button--secondary" to={`/companies/${analysis.company.companyId}`}>
              返回公司工作台
            </Link>
            <Link
              className="button button--ghost"
              to={`/companies/${analysis.company.companyId}/analysis/compare?fromPeriodId=${analysis.period.periodId}`}
            >
              打开多期对比
            </Link>
          </div>
        </div>

        <div className="hero__aside">
          <div className="surface surface--accent">
            <p className="eyebrow">阅读建议</p>
            <h3>{highestSeverityObservation ? '先看观察结果' : '先看指标概览'}</h3>
            <p>
              {highestSeverityObservation
                ? `本期共生成 ${formatCompactNumber(analysis.observations.length)} 条观察，最高严重级别为${formatObservationSeverity(highestSeverityObservation.severity)}。建议先阅读观察结果，再结合事实明细定位原因。`
                : '当前未生成额外观察项，建议先浏览核心指标，再下钻到事实明细确认本期表现。'}
            </p>
          </div>
          <div className="surface surface--soft">
            <p className="eyebrow">本期概览</p>
            <div className="chip-row spacer-top">
              <span className="chip chip--success">指标 {formatCompactNumber(analysis.metrics.length)}</span>
              <span className="chip chip--info">观察 {formatCompactNumber(analysis.observations.length)}</span>
              <span className="chip">事实 {formatCompactNumber(analysis.factsSummary.factCount)}</span>
            </div>
            <p className="spacer-top">规则版本 {analysis.analysisRun.ruleVersion} · 创建时间 {formatDateTime(analysis.analysisRun.createdAt)}</p>
          </div>
        </div>
      </section>

      <section className="surface">
        <div className="section-header">
          <div>
            <p className="eyebrow">概览摘要</p>
            <h2>当前期间的一页关键信息</h2>
            <p>先看数量和最高优先级信号，再决定优先进入指标、观察还是事实明细。</p>
          </div>
        </div>

        <div className="cards-grid">
          <article className="stat-card">
            <div className="stat-card__label">核心指标</div>
            <div className="stat-card__value">{formatCompactNumber(analysis.metrics.length)}</div>
          </article>
          <article className="stat-card">
            <div className="stat-card__label">观察项</div>
            <div className="stat-card__value">{formatCompactNumber(analysis.observations.length)}</div>
          </article>
          <article className="stat-card">
            <div className="stat-card__label">标准化事实</div>
            <div className="stat-card__value">{formatCompactNumber(analysis.factsSummary.factCount)}</div>
          </article>
          <article className="stat-card">
            <div className="stat-card__label">最高优先级信号</div>
            <div className="stat-card__value">
              {highestSeverityObservation
                ? formatObservationSeverity(highestSeverityObservation.severity)
                : '无观察'}
            </div>
          </article>
        </div>
      </section>

      <section className="surface">
        <div className="section-header">
          <div>
            <p className="eyebrow">指标</p>
            <h2>核心财务指标</h2>
            <p>默认按主题分组展示；当你只想看某一类指标时，也可以直接聚焦到对应分组。</p>
          </div>
        </div>

        {analysis.metrics.length > 0 ? (
          <div className="stack">
            <div className="analysis-focus-panel">
              <div className="mini-label">指标聚焦视图</div>
              <div className="chip-row spacer-top">
                {metricFocusOptions.map((option) => (
                  <button
                    aria-pressed={selectedMetricFocus === option.id}
                    className={`chip-button ${selectedMetricFocus === option.id ? 'chip-button--active' : ''}`}
                    key={option.id}
                    onClick={() => setSelectedMetricFocus(option.id)}
                    type="button"
                  >
                    {option.title}
                    <span className="chip-button__count">{formatCompactNumber(option.count)}</span>
                  </button>
                ))}
              </div>
              <p className="hint spacer-top">
                {focusedMetricGroup
                  ? `当前已聚焦 ${focusedMetricGroup.title}，更适合快速对照同类指标。`
                  : '当前展示全部指标分组，适合先做整体扫描，再缩小到某一类指标。'}
              </p>
            </div>

            <div className="stack">
              {visibleMetricGroups.map((group) => (
                <article className="analysis-subsection" key={group.id}>
                  <div className="split-header">
                    <div>
                      <h3>{group.title}</h3>
                      <p className="hint spacer-top">{group.description}</p>
                    </div>
                    <span className="badge">{formatCompactNumber(group.metrics.length)} 项指标</span>
                  </div>

                  <div className="metric-grid spacer-top">
                    {group.metrics.map((metric) => (
                      <article className="metric-card" key={metric.metricCode}>
                        <div className="split-header">
                          <div className="metric-card__label">{metric.metricLabel}</div>
                          <span className="chip chip--info">{metric.calculationVersion}</span>
                        </div>
                        <div className="metric-card__value">{formatMetricValue(metric.metricCode, metric.metricValue)}</div>
                        <div className="metric-card__formula">{metric.formula}</div>
                        <div className="badge-row spacer-top">
                          <span className="badge">{prettyCode(metric.metricCode)}</span>
                          <span className="badge">计算于 {formatDateTime(metric.computedAt)}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <PageEmptyState
            align="left"
            description="当前期间尚未返回任何可展示指标，请先确认分析任务是否已经完整执行。"
            title="当前期间未生成指标"
          />
        )}
      </section>

      <section className="surface">
        <div className="section-header">
          <div>
            <p className="eyebrow">观察项</p>
            <h2>规则观察结果</h2>
            <p>先看观察结论，再看证据摘要；只有证据结构较复杂时才额外展示原始 JSON。</p>
          </div>
        </div>

        {analysis.observations.length > 0 ? (
          <ul className="observation-list">
            {analysis.observations.map((observation) => {
              const evidenceSummary = summarizeObservationEvidence(observation.evidence)

              return (
                <li className="observation-card" key={observation.observationCode}>
                  <div className="split-header">
                    <div>
                      <strong>{prettyCode(observation.observationCode)}</strong>
                      <p className="hint spacer-top">{observation.message}</p>
                    </div>
                    <span className={severityTone(observation.severity)}>
                      {formatObservationSeverity(observation.severity)}
                    </span>
                  </div>

                  {evidenceSummary.entries.length > 0 ? (
                    <div className="evidence-grid spacer-top">
                      {evidenceSummary.entries.map((entry) => (
                        <div className="evidence-item" key={`${observation.observationCode}-${entry.key}`}>
                          <div className="mini-label">{entry.label}</div>
                          <strong>{entry.value}</strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <PageMessage
                      description="当前观察项没有返回额外证据字段，可以先依据上方结论判断是否需要进一步核查。"
                      title="当前观察项未附带额外证据"
                      tone="info"
                    />
                  )}

                  {evidenceSummary.showRawJson ? (
                    <div className="spacer-top">
                      <div className="mini-label">原始证据 JSON</div>
                      <pre className="json-block spacer-top">{JSON.stringify(observation.evidence, null, 2)}</pre>
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        ) : (
          <PageEmptyState
            align="left"
            description="当前期间没有触发额外观察项，说明暂未检测到需要特别提示的规则结果。"
            title="当前期间未生成观察项"
          />
        )}
      </section>

      <section className="surface">
        <div className="section-header">
          <div>
            <p className="eyebrow">事实摘要</p>
            <h2>标准化事实明细</h2>
            <p>默认展示全部报表事实；当你只关心某一张报表时，可以先按报表类型缩小范围。</p>
          </div>
        </div>

        {factsByStatement.length > 0 ? (
          <div className="stack">
            <div className="analysis-focus-panel">
              <div className="mini-label">事实筛选</div>
              <div className="chip-row spacer-top">
                {factFilterOptions.map((option) => (
                  <button
                    aria-pressed={selectedFactStatement === option.id}
                    className={`chip-button ${selectedFactStatement === option.id ? 'chip-button--active' : ''}`}
                    key={option.id}
                    onClick={() => setSelectedFactStatement(option.id)}
                    type="button"
                  >
                    {option.title}
                    <span className="chip-button__count">{formatCompactNumber(option.count)}</span>
                  </button>
                ))}
              </div>
              <p className="hint spacer-top">
                {selectedFactStatement === 'ALL'
                  ? '当前展示全部报表事实，适合先看全貌。'
                  : `当前仅展示 ${formatStatementType(selectedFactStatement)} 的事实明细。`}
              </p>
            </div>

            {visibleFactGroups.map((group) => (
              <article className="analysis-subsection" key={group.statementType}>
                <div className="split-header">
                  <h3>{formatStatementType(group.statementType)}</h3>
                  <span className="badge">{formatCompactNumber(group.facts.length)} 条事实</span>
                </div>

                <div className="table-wrap fact-table spacer-top">
                  <table>
                    <thead>
                      <tr>
                        <th>科目</th>
                        <th>金额</th>
                        <th>币种</th>
                        <th>单位倍率</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.facts.map((fact) => (
                        <tr key={`${fact.statementType}-${fact.lineItemCode}`}>
                          <td>
                            <strong>{fact.lineItemLabel}</strong>
                            <div className="hint">{fact.lineItemCode}</div>
                            <div className="hint">{fact.lineItemDescription}</div>
                          </td>
                          <td>{formatAmount(fact.amountValue, fact.currency)}</td>
                          <td>{fact.currency}</td>
                          <td>{fact.unitScale}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <PageEmptyState
            align="left"
            description="当前期间没有返回标准化事实明细，请先确认导入和分析链路是否完整。"
            title="当前期间未返回事实明细"
          />
        )}
      </section>

      <section className="surface">
        <div className="section-header">
          <div>
            <p className="eyebrow">运行元数据</p>
            <h2>分析任务信息</h2>
            <p>这组信息帮助你确认本期分析所使用的任务、规则版本以及生成时间。</p>
          </div>
        </div>

        <div className="cards-grid">
          <article className="stat-card">
            <div className="stat-card__label">分析任务</div>
            <div className="stat-card__value">#{analysis.analysisRun.analysisRunId}</div>
          </article>
          <article className="stat-card">
            <div className="stat-card__label">运行类型</div>
            <div className="stat-card__value">{prettyCode(analysis.analysisRun.runType)}</div>
          </article>
          <article className="stat-card">
            <div className="stat-card__label">规则版本</div>
            <div className="stat-card__value">{analysis.analysisRun.ruleVersion}</div>
          </article>
          <article className="stat-card">
            <div className="stat-card__label">创建时间</div>
            <div className="stat-card__value">{formatDateTime(analysis.analysisRun.createdAt)}</div>
          </article>
        </div>
      </section>
    </div>
  )
}
