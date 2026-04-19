import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageEmptyState } from '../components/PageEmptyState'
import { PageLoadingState } from '../components/PageLoadingState'
import { PageMessage } from '../components/PageMessage'
import { RecentAccessPanel } from '../components/RecentAccessPanel'
import { RequestErrorMessage } from '../components/RequestErrorMessage'
import {
  createRequestError,
  getCompanyPeriods,
  normalizeRequestError,
  type RequestErrorInfo,
} from '../lib/api'
import {
  getAnalysisContextAnalysisPath,
  getAnalysisContextComparisonPath,
  getAnalysisContextFocusPeriodLabel,
  readAnalysisContext,
  saveAnalysisContext,
} from '../lib/analysisContext'
import { formatCompactNumber, formatDate, formatPeriodLabel, formatPeriodType } from '../lib/formatters'
import {
  clearRecentCompanies,
  clearRecentImports,
  readRecentHistory,
  saveRecentCompany,
} from '../lib/recentHistory'
import type { CompanyPeriodListView } from '../types/api'

const COMPANY_ID_PATTERN = /^\d+$/

export function CompanyWorkspacePage() {
  const params = useParams<{ companyId?: string }>()
  const navigate = useNavigate()
  const [companyIdInput, setCompanyIdInput] = useState(params.companyId ?? '')
  const [periodList, setPeriodList] = useState<CompanyPeriodListView | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<RequestErrorInfo | null>(null)
  const [recentHistory, setRecentHistory] = useState(() => readRecentHistory())
  const [analysisContext, setAnalysisContext] = useState(() => readAnalysisContext())

  useEffect(() => {
    setCompanyIdInput(params.companyId ?? '')
  }, [params.companyId])

  useEffect(() => {
    if (!params.companyId) {
      setPeriodList(null)
      setError(null)
      setLoading(false)
      return
    }

    const normalizedCompanyId = params.companyId.trim()

    if (!COMPANY_ID_PATTERN.test(normalizedCompanyId)) {
      setPeriodList(null)
      setError(
        createRequestError({
          kind: 'validation',
          message: '公司 ID 只能包含数字，请输入后端返回的公司编号。',
          title: '公司 ID 格式无效',
        }),
      )
      setLoading(false)
      return
    }

    let cancelled = false

    async function loadPeriods() {
      setLoading(true)
      setError(null)

      try {
        const response = await getCompanyPeriods(normalizedCompanyId)
        if (!cancelled) {
          const recordedAt = new Date().toISOString()
          const sortedPeriods = [...response.periods].sort((left, right) =>
            right.periodEndDate.localeCompare(left.periodEndDate),
          )

          saveRecentCompany({
            companyId: response.company.companyId,
            externalCode: response.company.externalCode ?? undefined,
            lastViewedAt: recordedAt,
            latestPeriodId: sortedPeriods[0]?.periodId,
            name: response.company.name,
            periodCount: sortedPeriods.length,
          })
          setAnalysisContext(
            saveAnalysisContext({
              companyId: response.company.companyId,
              companyName: response.company.name,
              externalCode: response.company.externalCode ?? undefined,
              lastViewedAt: recordedAt,
              lastView: 'workspace',
              workspacePeriodId: sortedPeriods[0]?.periodId,
              workspacePeriodLabel: sortedPeriods[0]
                ? formatPeriodLabel(
                    sortedPeriods[0].fiscalYear,
                    sortedPeriods[0].periodType,
                    sortedPeriods[0].fiscalQuarter,
                  )
                : undefined,
            }),
          )
          setRecentHistory(readRecentHistory())
          setPeriodList({
            ...response,
            periods: sortedPeriods,
          })
        }
      } catch (caughtError) {
        if (!cancelled) {
          setError(normalizeRequestError(caughtError, '无法加载公司期间列表。'))
          setPeriodList(null)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadPeriods()

    return () => {
      cancelled = true
    }
  }, [params.companyId])

  function handleLookup() {
    const normalizedCompanyId = companyIdInput.trim()

    if (!normalizedCompanyId) {
      setError(
        createRequestError({
          kind: 'validation',
          message: '请输入公司 ID 后再查看公司工作台。',
          title: '缺少公司 ID',
        }),
      )
      return
    }

    if (!COMPANY_ID_PATTERN.test(normalizedCompanyId)) {
      setError(
        createRequestError({
          kind: 'validation',
          message: '公司 ID 只能包含数字，请输入后端返回的公司编号。',
          title: '公司 ID 格式无效',
        }),
      )
      return
    }

    navigate(`/companies/${normalizedCompanyId}`)
  }

  function handleLookupSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    handleLookup()
  }

  const showRecentAccess =
    !recentHistory.storageAvailable || recentHistory.imports.length > 0 || recentHistory.companies.length > 0
  const latestPeriod = periodList?.periods[0] ?? null
  const quarterlyPeriodCount =
    periodList?.periods.filter((period) => period.periodType === 'QUARTERLY').length ?? 0
  const annualPeriodCount =
    periodList?.periods.filter((period) => period.periodType === 'ANNUAL').length ?? 0
  const comparisonReady = (periodList?.periods.length ?? 0) > 1
  const companyNotFound = error?.status === 404
  const resumableContext = !params.companyId ? analysisContext.current : null
  const resumableWorkspacePath = resumableContext ? `/companies/${resumableContext.companyId}` : null
  const resumableAnalysisPath = getAnalysisContextAnalysisPath(resumableContext)
  const resumableComparisonPath = getAnalysisContextComparisonPath(resumableContext)
  const resumablePeriodLabel = getAnalysisContextFocusPeriodLabel(resumableContext)

  function handleClearRecentImports() {
    setRecentHistory(clearRecentImports())
  }

  function handleClearRecentCompanies() {
    setRecentHistory(clearRecentCompanies())
  }

  return (
    <div className="stack">
      <section className="form-card">
        <div className="section-header">
          <div>
            <p className="eyebrow">公司工作台</p>
            <h2>以公司 ID 为入口串起期间、单期分析和多期对比</h2>
            <p>这是最适合前端做“分析工作台”的页面，因为它同时连接期间列表、单期详情和多期对比视图。</p>
          </div>
        </div>

        <form onSubmit={handleLookupSubmit}>
          <div className="form-row">
            <div className="field">
              <label htmlFor="company-id">公司 ID</label>
              <input
                className="input"
                id="company-id"
                inputMode="numeric"
                placeholder="例如 1"
                value={companyIdInput}
                onChange={(event) => setCompanyIdInput(event.target.value)}
              />
            </div>
          </div>

          <div className="inline-actions spacer-top">
            <button className="button" type="submit">
              查看公司期间
            </button>
          </div>
        </form>
      </section>

      {resumableContext ? (
        <PageMessage
          actions={
            <>
              {resumableWorkspacePath ? (
                <Link className="button" to={resumableWorkspacePath}>
                  打开该公司工作台
                </Link>
              ) : null}
              {resumableAnalysisPath ? (
                <Link className="button button--secondary" to={resumableAnalysisPath}>
                  继续当前单期分析
                </Link>
              ) : null}
              {resumableComparisonPath ? (
                <Link className="button button--ghost" to={resumableComparisonPath}>
                  继续多期对比
                </Link>
              ) : null}
            </>
          }
          description={
            resumablePeriodLabel
              ? `最近查看的是 ${resumableContext.companyName ?? `公司 #${resumableContext.companyId}`} 的 ${resumablePeriodLabel}。你可以直接回到该公司的工作台、单期分析或多期对比。`
              : `最近查看的是 ${resumableContext.companyName ?? `公司 #${resumableContext.companyId}`}。你可以先回到该公司的工作台，再继续分析。`
          }
          title="继续最近分析上下文"
          tone="info"
        />
      ) : null}

      {showRecentAccess ? (
        <RecentAccessPanel
          companies={recentHistory.companies}
          imports={recentHistory.imports}
          onClearCompanies={handleClearRecentCompanies}
          onClearImports={handleClearRecentImports}
          storageAvailable={recentHistory.storageAvailable}
        />
      ) : null}

      {loading ? (
        <PageLoadingState
          description="正在读取该公司已导入的期间列表，并准备单期与多期分析入口。"
          title="正在加载公司期间"
        />
      ) : null}
      {error && !companyNotFound ? <RequestErrorMessage error={error} /> : null}

      {periodList ? (
        <>
          <section className="hero">
            <div className="hero__headline">
              <p className="eyebrow">公司工作台</p>
              <h1>{periodList.company.name}</h1>
              <p>
                公司 ID <code>{periodList.company.companyId}</code>
                {periodList.company.externalCode ? (
                  <>
                    {' '}· 外部代码 <code>{periodList.company.externalCode}</code>
                  </>
                ) : null}
              </p>

              <div className="cards-grid spacer-top">
                <div className="stat-card">
                  <div className="stat-card__label">已导入期间</div>
                  <div className="stat-card__value">{formatCompactNumber(periodList.periods.length)}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-card__label">年度期间</div>
                  <div className="stat-card__value">{formatCompactNumber(annualPeriodCount)}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-card__label">季度期间</div>
                  <div className="stat-card__value">{formatCompactNumber(quarterlyPeriodCount)}</div>
                </div>
              </div>

              <div className="inline-actions spacer-top">
                {latestPeriod ? (
                  <Link
                    className="button"
                    to={`/companies/${periodList.company.companyId}/analysis/${latestPeriod.periodId}`}
                  >
                    打开最新单期分析
                  </Link>
                ) : (
                  <Link className="button" to="/imports/new">
                    先去导入数据
                  </Link>
                )}
                <Link
                  className="button button--secondary"
                  to={
                    latestPeriod
                      ? `/companies/${periodList.company.companyId}/analysis/compare?fromPeriodId=${latestPeriod.periodId}`
                      : `/companies/${periodList.company.companyId}/analysis/compare`
                  }
                >
                  打开多期对比
                </Link>
              </div>
            </div>

            <div className="hero__aside">
              <div className="surface surface--accent">
                <p className="eyebrow">推荐下一步</p>
                <h3>{latestPeriod ? formatPeriodLabel(latestPeriod.fiscalYear, latestPeriod.periodType, latestPeriod.fiscalQuarter) : '先导入首个期间'}</h3>
                <p>
                  {latestPeriod
                    ? `建议先从最新期间 ${formatDate(latestPeriod.periodEndDate)} 的单期分析进入，再回到多期对比查看趋势。`
                    : '当前公司还没有可分析期间，建议先回到导入页补充一份财务报表数据。'}
                </p>
              </div>

              <PageMessage
                description={
                  comparisonReady
                    ? '当前公司已经具备多期对比条件，可以从工作台直接进入对比页。'
                    : '当前仅有一个期间，建议先补充更多期间后再使用多期对比。'
                }
                title={comparisonReady ? '多期对比已就绪' : '多期对比尚未就绪'}
                tone={comparisonReady ? 'success' : 'info'}
              />
            </div>
          </section>

          <section className="detail-grid">
            <article className="surface">
              <div className="section-header">
                <div>
                  <p className="eyebrow">期间列表</p>
                  <h3>从时间轴进入分析</h3>
                  <p>按最新期间优先展示，让你先进入最可能需要查看的分析结果，再决定是否切换到多期对比。</p>
                </div>
              </div>

              {periodList.periods.length > 0 ? (
                <ul className="period-list">
                  {periodList.periods.map((period, index) => (
                    <li key={period.periodId}>
                      <div className="split-header">
                        <strong>{formatPeriodLabel(period.fiscalYear, period.periodType, period.fiscalQuarter)}</strong>
                        <div className="chip-row">
                          {index === 0 ? <span className="chip chip--success">推荐从这里开始</span> : null}
                          {period.restated ? <span className="chip chip--info">重述期间</span> : null}
                        </div>
                      </div>
                      <p className="hint">
                        期间 ID <code>{period.periodId}</code> · 类型 {formatPeriodType(period.periodType, period.fiscalQuarter)} · 截止日期 {formatDate(period.periodEndDate)}
                      </p>
                      <div className="badge-row spacer-top">
                        <span className="badge">财年 {period.fiscalYear}</span>
                        <span className="badge">期间类型 {formatPeriodType(period.periodType, period.fiscalQuarter)}</span>
                        <span className="badge">截止日期 {formatDate(period.periodEndDate)}</span>
                      </div>
                      <div className="inline-actions spacer-top">
                        <Link
                          className="button button--secondary"
                          to={`/companies/${periodList.company.companyId}/analysis/${period.periodId}`}
                        >
                          查看单期分析
                        </Link>
                        <Link
                          className="button button--ghost"
                          to={`/companies/${periodList.company.companyId}/analysis/compare?fromPeriodId=${period.periodId}`}
                        >
                          查看多期对比
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <PageEmptyState
                  align="left"
                  description="当前公司存在，但还没有任何可分析期间。建议先导入至少一份财务报表，再回到工作台继续。"
                  title="该公司暂无可分析期间"
                  actions={
                    <Link className="button button--secondary" to="/imports/new">
                      前往导入页面
                    </Link>
                  }
                />
              )}
            </article>

            <aside className="surface surface--soft">
              <p className="eyebrow">导航建议</p>
              <h3>建议的查看顺序</h3>
              <div className="timeline">
                <div className="timeline-card">
                  <div className="timeline-card__title">
                    <h4>先看最新期间</h4>
                  </div>
                  <p>先进入最新期间的单期分析，快速确认当前指标、观察项和事实摘要。</p>
                </div>
                <div className="timeline-card">
                  <div className="timeline-card__title">
                    <h4>再看多期对比</h4>
                  </div>
                  <p>如果当前公司已有多个期间，再切到多期对比页判断趋势和变化幅度会更顺手。</p>
                </div>
                <div className="timeline-card">
                  <div className="timeline-card__title">
                    <h4>遇到空态时回到导入</h4>
                  </div>
                  <p>如果公司存在但没有期间，工作台会把你重新引导回导入页，而不是停在无动作的空列表上。</p>
                </div>
              </div>
            </aside>
          </section>
        </>
      ) : (
        !loading &&
        (!error || companyNotFound) && (
          <PageEmptyState
            align="left"
            description={
              companyNotFound
                ? `未找到公司 ID 为 ${params.companyId} 的工作台数据。你可以回到导入页先创建首个期间，或从最近访问中重新进入已存在的公司。`
                : '输入 companyId 后，这里会展示公司信息、期间列表，以及进入单期分析和多期对比的入口。'
            }
            title={companyNotFound ? '未找到对应公司' : '输入公司 ID 后查看工作台'}
            actions={
              <>
                <Link className="button" to="/imports/new">
                  前往导入页面
                </Link>
                <Link className="button button--secondary" to="/companies">
                  返回公司工作台入口
                </Link>
              </>
            }
          />
        )
      )}
    </div>
  )
}
