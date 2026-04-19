import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageEmptyState } from '../components/PageEmptyState'
import { PageLoadingState } from '../components/PageLoadingState'
import { PageMessage } from '../components/PageMessage'
import { RecentAccessPanel } from '../components/RecentAccessPanel'
import { RequestErrorMessage } from '../components/RequestErrorMessage'
import {
  createRequestError,
  getImportStatus,
  normalizeRequestError,
  type RequestErrorInfo,
} from '../lib/api'
import { formatDateTime, formatImportSourceType } from '../lib/formatters'
import {
  formatImportStatusLabel,
  getImportStatusCategory,
  getImportStatusHeadline,
  importStatusChipTone,
  importStatusMessageTone,
  shouldAutoRefreshImportStatus,
  summarizeImportRawPayload,
  summarizeImportResultDetails,
} from '../lib/importStatus'
import {
  clearRecentCompanies,
  clearRecentImports,
  readRecentHistory,
  saveRecentCompany,
  saveRecentImport,
} from '../lib/recentHistory'
import type { FinancialStatementImportStatusResponse } from '../types/api'

const IMPORT_ID_PATTERN = /^\d+$/

export function ImportStatusPage() {
  const params = useParams<{ importId?: string }>()
  const navigate = useNavigate()
  const [importIdInput, setImportIdInput] = useState(params.importId ?? '')
  const [status, setStatus] = useState<FinancialStatementImportStatusResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<RequestErrorInfo | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null)
  const [recentHistory, setRecentHistory] = useState(() => readRecentHistory())

  useEffect(() => {
    setImportIdInput(params.importId ?? '')
    setStatus(null)
    setError(null)
    setLastUpdatedAt(null)
    setRefreshKey(0)
  }, [params.importId])

  useEffect(() => {
    if (!params.importId) {
      setStatus(null)
      setLastUpdatedAt(null)
      setError(null)
      setLoading(false)
      return
    }

    const normalizedImportId = params.importId.trim()

    if (!IMPORT_ID_PATTERN.test(normalizedImportId)) {
      setStatus(null)
      setLastUpdatedAt(null)
      setError(
        createRequestError({
          kind: 'validation',
          message: '导入 ID 只能包含数字，请检查后重新查询。',
          title: '导入 ID 格式无效',
        }),
      )
      setLoading(false)
      return
    }

    let cancelled = false

    async function loadImportStatus() {
      setLoading(true)
      setError(null)

      try {
        const response = await getImportStatus(normalizedImportId)
        if (!cancelled) {
          const recordedAt = new Date().toISOString()
          const payloadSummary = summarizeImportRawPayload(response.rawPayload)
          const companyName = payloadSummary.find((item) => item.key === 'company.name')?.value
          const externalCode = payloadSummary.find((item) => item.key === 'company.externalCode')?.value

          saveRecentImport({
            companyId: response.companyId,
            companyName,
            importId: response.importId,
            lastViewedAt: recordedAt,
            periodId: response.periodId,
            sourceReference: response.sourceReference,
            status: response.status,
          })
          saveRecentCompany({
            companyId: response.companyId,
            externalCode,
            lastImportId: response.importId,
            lastViewedAt: recordedAt,
            latestPeriodId: response.periodId,
            name: companyName,
          })
          setRecentHistory(readRecentHistory())
          setStatus(response)
          setLastUpdatedAt(recordedAt)
        }
      } catch (caughtError) {
        if (!cancelled) {
          setError(normalizeRequestError(caughtError, '无法加载导入状态。'))
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadImportStatus()

    return () => {
      cancelled = true
    }
  }, [params.importId, refreshKey])

  useEffect(() => {
    if (!params.importId || loading || error || !shouldAutoRefreshImportStatus(status?.status)) {
      return
    }

    const timer = window.setTimeout(() => {
      setRefreshKey((current) => current + 1)
    }, 5000)

    return () => {
      window.clearTimeout(timer)
    }
  }, [error, loading, params.importId, status?.status])

  function handleRefresh() {
    if (!params.importId || loading) {
      return
    }

    setRefreshKey((current) => current + 1)
  }

  function handleLookup() {
    const normalizedImportId = importIdInput.trim()

    if (!normalizedImportId) {
      setError(
        createRequestError({
          kind: 'validation',
          message: '请输入导入 ID 后再查询状态。',
          title: '缺少导入 ID',
        }),
      )
      return
    }

    if (!IMPORT_ID_PATTERN.test(normalizedImportId)) {
      setError(
        createRequestError({
          kind: 'validation',
          message: '导入 ID 只能包含数字，请输入后端返回的导入编号。',
          title: '导入 ID 格式无效',
        }),
      )
      return
    }

    if (normalizedImportId === params.importId) {
      handleRefresh()
      return
    }

    navigate(`/imports/${normalizedImportId}`)
  }

  function handleLookupSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    handleLookup()
  }

  const statusCategory = getImportStatusCategory(status?.status)
  const headline = getImportStatusHeadline(statusCategory)
  const resultSummary = summarizeImportResultDetails(status?.resultDetails ?? null)
  const rawPayloadSummary = summarizeImportRawPayload(status?.rawPayload)
  const hasResultDetails = status?.resultDetails !== null && status?.resultDetails !== undefined
  const hasRawPayload = status?.rawPayload !== null && status?.rawPayload !== undefined
  const showRecentAccess =
    !recentHistory.storageAvailable || recentHistory.imports.length > 0 || recentHistory.companies.length > 0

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
            <p className="eyebrow">导入状态</p>
            <h2>查询导入结果</h2>
            <p>后端会返回导入状态、时间戳、源引用以及结果摘要，适合做导入工作台的详情页。</p>
          </div>
        </div>

        <form onSubmit={handleLookupSubmit}>
          <div className="form-row">
            <div className="field">
              <label htmlFor="import-id">导入 ID</label>
              <input
                className="input"
                id="import-id"
                inputMode="numeric"
                placeholder="例如 1"
                value={importIdInput}
                onChange={(event) => setImportIdInput(event.target.value)}
              />
            </div>
          </div>

          <div className="inline-actions spacer-top">
            <button className="button" type="submit">
              {loading && !status ? '查询中...' : '查询状态'}
            </button>
            <button
              className="button button--secondary"
              disabled={!params.importId || loading}
              onClick={handleRefresh}
              type="button"
            >
              {loading && status ? '刷新中...' : '立即刷新'}
            </button>
            <Link className="button button--ghost" to="/imports/new">
              发起新的导入
            </Link>
          </div>
        </form>
      </section>

      {showRecentAccess ? (
        <RecentAccessPanel
          companies={recentHistory.companies}
          imports={recentHistory.imports}
          onClearCompanies={handleClearRecentCompanies}
          onClearImports={handleClearRecentImports}
          storageAvailable={recentHistory.storageAvailable}
        />
      ) : null}

      {loading && !status ? (
        <PageLoadingState
          description="正在读取导入任务的处理进度、结果摘要和原始载荷。"
          title="正在加载导入状态"
        />
      ) : null}
      {error ? <RequestErrorMessage error={error} /> : null}

      {status ? (
        <>
          <PageMessage
            actions={
              shouldAutoRefreshImportStatus(status.status) ? (
                <button className="button button--secondary" disabled={loading} onClick={handleRefresh} type="button">
                  {loading ? '刷新中...' : '立即刷新'}
                </button>
              ) : undefined
            }
            description={headline.description}
            title={headline.title}
            tone={importStatusMessageTone(statusCategory)}
          >
            {status.message ? <p className="spacer-top">后端说明：{status.message}</p> : null}
            {lastUpdatedAt ? <p className="spacer-top">最近刷新：{formatDateTime(lastUpdatedAt)}</p> : null}
          </PageMessage>

          <section className="grid-two">
            <article className="surface">
              <div className="section-header">
                <div>
                  <p className="eyebrow">概览</p>
                  <h3>导入 #{status.importId}</h3>
                </div>
                <span className={importStatusChipTone(statusCategory)}>
                  {formatImportStatusLabel(status.status)}
                </span>
              </div>

              <div className="cards-grid">
                <div className="stat-card">
                  <div className="stat-card__label">公司 ID</div>
                  <div className="stat-card__value">{status.companyId}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-card__label">期间 ID</div>
                  <div className="stat-card__value">{status.periodId}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-card__label">来源类型</div>
                  <div className="stat-card__value">{formatImportSourceType(status.sourceType)}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-card__label">最近刷新</div>
                  <div className="stat-card__value">{formatDateTime(lastUpdatedAt)}</div>
                </div>
              </div>

              <div className="stack spacer-top">
                <div>
                  <div className="mini-label">来源引用</div>
                  <strong>{status.sourceReference}</strong>
                </div>
                <div>
                  <div className="mini-label">创建时间</div>
                  <strong>{formatDateTime(status.createdAt)}</strong>
                </div>
                <div>
                  <div className="mini-label">完成时间</div>
                  <strong>{formatDateTime(status.completedAt)}</strong>
                </div>
              </div>

              <div className="inline-actions spacer-top">
                <Link className="button button--secondary" to={`/companies/${status.companyId}`}>
                  打开公司工作台
                </Link>
                {statusCategory === 'success' ? (
                  <Link className="button button--ghost" to={`/companies/${status.companyId}/analysis/${status.periodId}`}>
                    打开单期分析
                  </Link>
                ) : null}
              </div>
            </article>

            <div className="stack">
              <article className="surface">
                <div className="split-header">
                  <div>
                    <p className="eyebrow">结果摘要</p>
                    <h3>处理结果概览</h3>
                  </div>
                </div>

                {resultSummary.length > 0 ? (
                  <div className="cards-grid">
                    {resultSummary.map((item) => (
                      <div className="stat-card" key={item.key}>
                        <div className="stat-card__label">{item.label}</div>
                        <div className="stat-card__value">{item.value}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <PageEmptyState
                    align="left"
                    description="后端尚未返回可摘要的 resultDetails，可以继续查看原始 JSON。"
                    title="暂无结果摘要"
                  />
                )}
              </article>

              <article className="surface">
                <div className="split-header">
                  <div>
                    <p className="eyebrow">载荷摘要</p>
                    <h3>原始请求关键信息</h3>
                  </div>
                </div>

                {rawPayloadSummary.length > 0 ? (
                  <div className="cards-grid">
                    {rawPayloadSummary.map((item) => (
                      <div className="stat-card" key={item.key}>
                        <div className="stat-card__label">{item.label}</div>
                        <div className="stat-card__value">{item.value}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <PageEmptyState
                    align="left"
                    description="当前原始载荷无法提取结构化摘要，请结合下方原始 JSON 判断。"
                    title="暂无载荷摘要"
                  />
                )}
              </article>

              <article className="json-card">
                <div className="split-header">
                  <h3>结果详情 JSON</h3>
                </div>
                {hasResultDetails ? (
                  <pre className="json-block">{JSON.stringify(status.resultDetails, null, 2)}</pre>
                ) : (
                  <PageEmptyState
                    align="left"
                    description="后端当前没有返回 resultDetails。"
                    title="结果详情为空"
                  />
                )}
              </article>

              <article className="json-card">
                <div className="split-header">
                  <h3>原始载荷 JSON</h3>
                </div>
                {hasRawPayload ? (
                  <pre className="json-block">{JSON.stringify(status.rawPayload, null, 2)}</pre>
                ) : (
                  <PageEmptyState
                    align="left"
                    description="后端当前没有返回 rawPayload。"
                    title="原始载荷为空"
                  />
                )}
              </article>
            </div>
          </section>
        </>
      ) : null}

      {!loading && !error && !status ? (
        <PageEmptyState
          description={
            params.importId
              ? '当前没有返回可展示的导入结果，请检查导入 ID 是否正确。'
              : '输入导入 ID 后，这里会展示处理状态、结果摘要和原始载荷。'
          }
          title={params.importId ? '未找到对应导入结果' : '输入导入 ID 后查看状态'}
          actions={
            <Link className="button button--secondary" to="/imports/new">
              前往导入页面
            </Link>
          }
        />
      ) : null}
    </div>
  )
}
