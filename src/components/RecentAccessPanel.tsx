import { Link } from 'react-router-dom'
import { getAnalysisContextComparisonPath } from '../lib/analysisContext'
import { formatCompactNumber, formatDateTime } from '../lib/formatters'
import { formatImportStatusLabel, getImportStatusCategory } from '../lib/importStatus'
import type { RecentCompanyRecord, RecentImportRecord } from '../lib/recentHistory'
import { PageEmptyState } from './PageEmptyState'
import { PageMessage } from './PageMessage'

interface RecentAccessPanelProps {
  companies: RecentCompanyRecord[]
  imports: RecentImportRecord[]
  onClearCompanies: () => void
  onClearImports: () => void
  storageAvailable: boolean
}

export function RecentAccessPanel({
  companies,
  imports,
  onClearCompanies,
  onClearImports,
  storageAvailable,
}: RecentAccessPanelProps) {
  return (
    <section className="surface surface--soft">
      <div className="section-header">
        <div>
          <p className="eyebrow">快捷入口</p>
          <h3>最近访问</h3>
          <p>把最近处理过的导入和公司保存在本地，减少重复输入导入 ID 或公司 ID。</p>
        </div>
      </div>

      {!storageAvailable ? (
        <PageMessage
          description="当前浏览器无法访问本地存储，最近记录不会被保留，但页面主流程仍可正常使用。"
          title="最近记录当前不可用"
          tone="info"
        />
      ) : (
        <div className="stack">
          <section>
            <div className="split-header">
              <h4>最近导入</h4>
              {imports.length > 0 ? (
                <button className="button button--ghost" onClick={onClearImports} type="button">
                  清空最近导入
                </button>
              ) : null}
            </div>

            {imports.length > 0 ? (
              <ul className="route-list">
                {imports.map((item) => {
                  const statusCategory = getImportStatusCategory(item.status)

                  return (
                    <li key={item.importId}>
                      <strong>导入 #{item.importId}</strong>
                      <p className="hint">
                        {item.companyName ? `${item.companyName} · ` : ''}
                        状态 {formatImportStatusLabel(item.status)}
                        {item.companyId ? ` · 公司 ID ${item.companyId}` : ''}
                        {item.periodId ? ` · 期间 ID ${item.periodId}` : ''}
                      </p>
                      {item.sourceReference ? <p className="hint">来源引用 {item.sourceReference}</p> : null}
                      <div className="chip-row spacer-top">
                        <span
                          className={
                            statusCategory === 'success'
                              ? 'chip chip--success'
                              : statusCategory === 'failure'
                                ? 'chip chip--danger'
                                : statusCategory === 'processing'
                                  ? 'chip chip--info'
                                  : 'chip'
                          }
                        >
                          {formatImportStatusLabel(item.status)}
                        </span>
                        <span className="chip">最近访问 {formatDateTime(item.lastViewedAt)}</span>
                      </div>
                      <div className="inline-actions spacer-top">
                        <Link className="button button--secondary" to={`/imports/${item.importId}`}>
                          打开导入状态
                        </Link>
                        {item.companyId ? (
                          <Link className="button button--ghost" to={`/companies/${item.companyId}`}>
                            打开公司工作台
                          </Link>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <PageEmptyState
                align="left"
                description="完成一次导入或打开导入状态页后，这里会保留最近使用过的入口。"
                title="还没有最近导入"
              />
            )}
          </section>

          <section>
            <div className="split-header">
              <h4>最近公司</h4>
              {companies.length > 0 ? (
                <button className="button button--ghost" onClick={onClearCompanies} type="button">
                  清空最近公司
                </button>
              ) : null}
            </div>

            {companies.length > 0 ? (
              <ul className="route-list">
                {companies.map((item) => (
                  <li key={item.companyId}>
                    <strong>{item.name ?? `公司 #${item.companyId}`}</strong>
                    <p className="hint">
                      公司 ID {item.companyId}
                      {item.externalCode ? ` · 外部代码 ${item.externalCode}` : ''}
                      {typeof item.periodCount === 'number' ? ` · 期间数 ${formatCompactNumber(item.periodCount)}` : ''}
                    </p>
                    <div className="chip-row spacer-top">
                      <span className="chip">最近访问 {formatDateTime(item.lastViewedAt)}</span>
                      {item.lastImportId ? <span className="chip chip--info">最近导入 #{item.lastImportId}</span> : null}
                    </div>
                    <div className="inline-actions spacer-top">
                      <Link className="button button--secondary" to={`/companies/${item.companyId}`}>
                        打开公司工作台
                      </Link>
                      <Link
                        className="button button--ghost"
                        to={
                          getAnalysisContextComparisonPath({
                            companyId: item.companyId,
                            companyName: item.name,
                            lastViewedAt: item.lastViewedAt,
                            lastView: 'workspace',
                            workspacePeriodId: item.latestPeriodId,
                          }) ?? `/companies/${item.companyId}/analysis/compare`
                        }
                      >
                        打开多期对比
                      </Link>
                      {item.latestPeriodId ? (
                        <Link className="button button--ghost" to={`/companies/${item.companyId}/analysis/${item.latestPeriodId}`}>
                          打开最近单期分析
                        </Link>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <PageEmptyState
                align="left"
                description="打开公司工作台或导入状态页后，这里会保留最近访问过的公司入口。"
                title="还没有最近公司"
              />
            )}
          </section>
        </div>
      )}
    </section>
  )
}
