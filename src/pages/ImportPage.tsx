import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageMessage } from '../components/PageMessage'
import { RecentAccessPanel } from '../components/RecentAccessPanel'
import { RequestErrorMessage } from '../components/RequestErrorMessage'
import {
  clearRecentCompanies,
  clearRecentImports,
  readRecentHistory,
  saveRecentCompany,
  saveRecentImport,
} from '../lib/recentHistory'
import {
  createRequestError,
  normalizeRequestError,
  submitFinancialStatementImport,
  type RequestErrorInfo,
} from '../lib/api'
import {
  buildImportRequestFromFormDraft,
  CURRENCY_PRESETS,
  createDefaultImportFormDraft,
  createEmptyImportFormDraft,
  createImportFormDraftFromRequest,
  createStatementItemDraft,
  getMissingRequiredLineItemCodes,
  serializeImportFormDraft,
  STATEMENT_SECTIONS_BY_TYPE,
  STATEMENT_TYPE_ORDER,
  summarizeImportFormDraft,
  tryConvertJsonToFormDraft,
  UNIT_SCALE_PRESETS,
  type ImportEditorMode,
  type ImportFormDraft,
} from '../lib/importEditor'
import { DEFAULT_IMPORT_PAYLOAD, IMPORT_TEMPLATES } from '../lib/samplePayload'
import type {
  FinancialStatementImportAcceptedResponse,
  StatementType,
} from '../types/api'

function toValidationError(error: {
  details: string[]
  message: string
  title: string
}): RequestErrorInfo {
  return createRequestError({
    details: error.details,
    kind: 'validation',
    message: error.message,
    title: error.title,
  })
}

function summarizeState(mode: ImportEditorMode) {
  return mode === 'form' ? '表单模式' : 'JSON 模式'
}

const EDITOR_MODE_ORDER: ImportEditorMode[] = ['form', 'json']
const EDITOR_MODE_TAB_ID: Record<ImportEditorMode, string> = {
  form: 'import-mode-tab-form',
  json: 'import-mode-tab-json',
}
const EDITOR_MODE_PANEL_ID: Record<ImportEditorMode, string> = {
  form: 'import-mode-panel-form',
  json: 'import-mode-panel-json',
}

export function ImportPage() {
  const [mode, setMode] = useState<ImportEditorMode>('form')
  const [selectedTemplateId, setSelectedTemplateId] = useState(IMPORT_TEMPLATES[0].id)
  const [formDraft, setFormDraft] = useState<ImportFormDraft>(() => createDefaultImportFormDraft())
  const [jsonText, setJsonText] = useState(DEFAULT_IMPORT_PAYLOAD)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<FinancialStatementImportAcceptedResponse | null>(null)
  const [error, setError] = useState<RequestErrorInfo | null>(null)
  const [modeError, setModeError] = useState<RequestErrorInfo | null>(null)
  const [recentHistory, setRecentHistory] = useState(() => readRecentHistory())

  const selectedTemplate =
    IMPORT_TEMPLATES.find((template) => template.id === selectedTemplateId) ?? IMPORT_TEMPLATES[0]
  const formBuildResult = buildImportRequestFromFormDraft(formDraft)
  const jsonDraftResult = tryConvertJsonToFormDraft(jsonText)
  const jsonBuildResult = jsonDraftResult.ok ? buildImportRequestFromFormDraft(jsonDraftResult.draft) : null
  const currentPreviewDraft = mode === 'form' ? formDraft : jsonDraftResult.ok ? jsonDraftResult.draft : null
  const missingRequired = currentPreviewDraft ? getMissingRequiredLineItemCodes(currentPreviewDraft) : null
  const currentBuildResult = mode === 'form' ? formBuildResult : jsonBuildResult
  const currentSummary =
    mode === 'form'
      ? formBuildResult.summary
      : jsonBuildResult?.summary ?? (jsonDraftResult.ok ? summarizeImportFormDraft(jsonDraftResult.draft) : null)
  const currentIssue =
    mode === 'form'
      ? (formBuildResult.ok ? null : formBuildResult.issue)
      : (!jsonDraftResult.ok ? jsonDraftResult.issue : jsonBuildResult && !jsonBuildResult.ok ? jsonBuildResult.issue : null)
  const activeIssue = modeError ?? currentIssue
  const canSubmit = Boolean(currentBuildResult?.ok) && !submitting
  const stateTone =
    mode === 'json' && !jsonDraftResult.ok ? 'chip chip--danger' : activeIssue ? 'chip chip--info' : 'chip chip--success'
  const stateLabel =
    mode === 'json' && !jsonDraftResult.ok ? '切换受阻' : activeIssue ? '待完善' : '可提交'
  const showRecentAccess =
    !recentHistory.storageAvailable || recentHistory.imports.length > 0 || recentHistory.companies.length > 0

  function clearTransientMessages() {
    setModeError(null)
    setError(null)
    setResult(null)
  }

  function updateFormDraft(mutator: (current: ImportFormDraft) => ImportFormDraft) {
    setFormDraft((current) => mutator(current))
    setModeError(null)
  }

  function handleSwitchMode(nextMode: ImportEditorMode) {
    if (nextMode === mode) {
      return
    }

    if (nextMode === 'json') {
      setJsonText(serializeImportFormDraft(formDraft))
      setModeError(null)
      setMode('json')
      return
    }

    const conversion = tryConvertJsonToFormDraft(jsonText)
    if (!conversion.ok) {
      setModeError(toValidationError(conversion.issue))
      return
    }

    setFormDraft(conversion.draft)
    setModeError(null)
    setMode('form')
  }

  function handleResetSample() {
    setFormDraft(createImportFormDraftFromRequest(selectedTemplate.request))
    setJsonText(JSON.stringify(selectedTemplate.request, null, 2))
    clearTransientMessages()
  }

  function handleApplyTemplate(templateId = selectedTemplate.id) {
    const template = IMPORT_TEMPLATES.find((current) => current.id === templateId) ?? IMPORT_TEMPLATES[0]
    setSelectedTemplateId(template.id)
    setFormDraft(createImportFormDraftFromRequest(template.request))
    setJsonText(JSON.stringify(template.request, null, 2))
    clearTransientMessages()
  }

  function handleClearDraft() {
    const emptyDraft = createEmptyImportFormDraft()
    setFormDraft(emptyDraft)
    setJsonText(serializeImportFormDraft(emptyDraft))
    clearTransientMessages()
  }

  function handleClearRecentImports() {
    setRecentHistory(clearRecentImports())
  }

  function handleClearRecentCompanies() {
    setRecentHistory(clearRecentCompanies())
  }

  async function handleSubmit() {
    clearTransientMessages()

    if (mode === 'json' && !jsonDraftResult.ok) {
      setError(toValidationError(jsonDraftResult.issue))
      return
    }

    if (!currentBuildResult || !currentBuildResult.ok) {
      setError(
        toValidationError(
          currentBuildResult?.issue ?? {
            details: [],
            message: '当前内容还不能提交，请先完成编辑。',
            title: '前端校验未通过',
          },
        ),
      )
      return
    }

    setSubmitting(true)

    try {
      const response = await submitFinancialStatementImport(currentBuildResult.request)
      const recordedAt = new Date().toISOString()

      saveRecentImport({
        companyId: response.companyId,
        companyName: currentBuildResult.request.company.name,
        importId: response.importId,
        lastViewedAt: recordedAt,
        periodId: response.periodId,
        sourceReference: currentBuildResult.request.source.sourceReference,
        status: response.status,
      })
      saveRecentCompany({
        companyId: response.companyId,
        externalCode: currentBuildResult.request.company.externalCode,
        lastImportId: response.importId,
        lastViewedAt: recordedAt,
        latestPeriodId: response.periodId,
        name: currentBuildResult.request.company.name,
      })
      setRecentHistory(readRecentHistory())
      setResult(response)
    } catch (caughtError) {
      setError(normalizeRequestError(caughtError, '提交导入时发生未预期错误。'))
    } finally {
      setSubmitting(false)
    }
  }

  function updateTextField<
    TSection extends 'company' | 'period' | 'source',
    TField extends keyof ImportFormDraft[TSection],
  >(section: TSection, field: TField, value: string) {
    updateFormDraft((current) => ({
      ...current,
      [section]: {
        ...current[section],
        [field]: value,
      },
    }))
  }

  function addStatementItem(statementType: StatementType) {
    updateFormDraft((current) => ({
      ...current,
      statements: {
        ...current.statements,
        [statementType]: {
          ...current.statements[statementType],
          items: [...current.statements[statementType].items, createStatementItemDraft()],
        },
      },
    }))
  }

  function removeStatementItem(statementType: StatementType, itemId: string) {
    updateFormDraft((current) => ({
      ...current,
      statements: {
        ...current.statements,
        [statementType]: {
          ...current.statements[statementType],
          items: current.statements[statementType].items.filter((item) => item.id !== itemId),
        },
      },
    }))
  }

  function updateStatementItem(
    statementType: StatementType,
    itemId: string,
    field: 'code' | 'currency' | 'unitScale' | 'value',
    value: string,
  ) {
    updateFormDraft((current) => ({
      ...current,
      statements: {
        ...current.statements,
        [statementType]: {
          ...current.statements[statementType],
          items: current.statements[statementType].items.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  [field]: value,
                }
              : item,
          ),
        },
      },
    }))
  }

  function focusModeTab(nextMode: ImportEditorMode) {
    window.requestAnimationFrame(() => {
      document.getElementById(EDITOR_MODE_TAB_ID[nextMode])?.focus()
    })
  }

  function handleModeKeyDown(currentMode: ImportEditorMode, key: string) {
    const currentIndex = EDITOR_MODE_ORDER.indexOf(currentMode)

    if (key === 'ArrowRight') {
      const nextMode = EDITOR_MODE_ORDER[(currentIndex + 1) % EDITOR_MODE_ORDER.length]
      handleSwitchMode(nextMode)
      focusModeTab(nextMode)
      return
    }

    if (key === 'ArrowLeft') {
      const nextMode = EDITOR_MODE_ORDER[
        (currentIndex - 1 + EDITOR_MODE_ORDER.length) % EDITOR_MODE_ORDER.length
      ]
      handleSwitchMode(nextMode)
      focusModeTab(nextMode)
      return
    }

    if (key === 'Home') {
      handleSwitchMode(EDITOR_MODE_ORDER[0])
      focusModeTab(EDITOR_MODE_ORDER[0])
      return
    }

    if (key === 'End') {
      const nextMode = EDITOR_MODE_ORDER[EDITOR_MODE_ORDER.length - 1]
      handleSwitchMode(nextMode)
      focusModeTab(nextMode)
    }
  }

  return (
    <div className="detail-grid">
      <section className="form-card">
        <div className="section-header">
          <div>
            <p className="eyebrow">发起导入</p>
            <h2>标准化财务报表导入编辑器</h2>
            <p>
              表单模式适合结构化录入公司、期间和报表条目，JSON 模式适合查看与微调最终请求体。
            </p>
          </div>
        </div>

        <div className="editor-mode-switch" role="tablist" aria-label="导入编辑模式">
          <button
            aria-controls={EDITOR_MODE_PANEL_ID.form}
            aria-selected={mode === 'form'}
            className={`button ${mode === 'form' ? '' : 'button--secondary'}`}
            id={EDITOR_MODE_TAB_ID.form}
            onClick={() => handleSwitchMode('form')}
            onKeyDown={(event) => {
              if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
                event.preventDefault()
                handleModeKeyDown('form', event.key)
              }
            }}
            role="tab"
            tabIndex={mode === 'form' ? 0 : -1}
            type="button"
          >
            表单模式
          </button>
          <button
            aria-controls={EDITOR_MODE_PANEL_ID.json}
            aria-selected={mode === 'json'}
            className={`button ${mode === 'json' ? '' : 'button--secondary'}`}
            id={EDITOR_MODE_TAB_ID.json}
            onClick={() => handleSwitchMode('json')}
            onKeyDown={(event) => {
              if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
                event.preventDefault()
                handleModeKeyDown('json', event.key)
              }
            }}
            role="tab"
            tabIndex={mode === 'json' ? 0 : -1}
            type="button"
          >
            JSON 模式
          </button>
        </div>

        <section className="editor-section spacer-bottom">
          <div className="section-header">
            <div>
              <h3>样例模板</h3>
              <p>先套用一份年度模板，再按你的公司数据继续编辑，会比从空白开始更快。</p>
            </div>
          </div>
          <div className="grid-two">
            <div className="field">
              <label htmlFor="import-template">导入模板</label>
              <select
                className="input"
                id="import-template"
                onChange={(event) => setSelectedTemplateId(event.target.value)}
                value={selectedTemplate.id}
              >
                {IMPORT_TEMPLATES.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-actions inline-actions--align-end">
              <button className="button button--secondary" onClick={() => handleApplyTemplate()} type="button">
                应用模板
              </button>
              <button className="button button--secondary" onClick={handleResetSample} type="button">
                恢复当前模板
              </button>
              <button className="button button--ghost" onClick={handleClearDraft} type="button">
                清空重填
              </button>
            </div>
          </div>
          <p className="hint spacer-top">{selectedTemplate.description}</p>
        </section>

        {mode === 'form' ? (
          <div
            aria-labelledby={EDITOR_MODE_TAB_ID.form}
            className="form-grid"
            id={EDITOR_MODE_PANEL_ID.form}
            role="tabpanel"
          >
            <div className="grid-two">
              <section className="editor-section">
                <div className="section-header">
                  <div>
                    <h3>公司信息</h3>
                    <p>录入导入目标公司的展示名称与可选外部代码。</p>
                  </div>
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="company-name">公司名称</label>
                    <input
                      className="input"
                      id="company-name"
                      onChange={(event) => updateTextField('company', 'name', event.target.value)}
                      value={formDraft.company.name}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="company-external-code">公司外部代码</label>
                    <input
                      className="input"
                      id="company-external-code"
                      onChange={(event) => updateTextField('company', 'externalCode', event.target.value)}
                      value={formDraft.company.externalCode}
                    />
                  </div>
                </div>
              </section>

              <section className="editor-section">
                <div className="section-header">
                  <div>
                    <h3>期间与来源</h3>
                    <p>当前导入 API 仅支持年度导入，来源类型固定为手动 JSON。</p>
                  </div>
                </div>
                <div className="form-grid">
                  <div className="grid-two">
                    <div className="field">
                      <label htmlFor="period-type">期间类型</label>
                      <input className="input" id="period-type" readOnly value="ANNUAL" />
                    </div>
                    <div className="field">
                      <label htmlFor="period-fiscal-year">财年</label>
                      <input
                        className="input"
                        id="period-fiscal-year"
                        inputMode="numeric"
                        onChange={(event) => updateTextField('period', 'fiscalYear', event.target.value)}
                        value={formDraft.period.fiscalYear}
                      />
                    </div>
                  </div>

                  <div className="grid-two">
                    <div className="field">
                      <label htmlFor="period-end-date">期末日期</label>
                      <input
                        className="input"
                        id="period-end-date"
                        onChange={(event) => updateTextField('period', 'periodEndDate', event.target.value)}
                        type="date"
                        value={formDraft.period.periodEndDate}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="source-type">来源类型</label>
                      <input className="input" id="source-type" readOnly value="MANUAL_JSON" />
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="source-reference">来源引用</label>
                    <input
                      className="input"
                      id="source-reference"
                      onChange={(event) => updateTextField('source', 'sourceReference', event.target.value)}
                      value={formDraft.source.sourceReference}
                    />
                  </div>
                </div>
              </section>
            </div>

            <datalist id="import-currency-options">
              {CURRENCY_PRESETS.map((currency) => (
                <option key={currency} value={currency} />
              ))}
            </datalist>

            <datalist id="import-unit-scale-options">
              {UNIT_SCALE_PRESETS.map((unitScale) => (
                <option key={unitScale} value={unitScale} />
              ))}
            </datalist>

            {STATEMENT_TYPE_ORDER.map((statementType) => {
              const section = STATEMENT_SECTIONS_BY_TYPE[statementType]
              const recommendedCodes = section.lineItems.filter((item) => item.requiredForV1)

              return (
                <section className="editor-section" key={statementType}>
                  <div className="section-header">
                    <div>
                      <h3>{section.title}</h3>
                      <p>{section.description}</p>
                    </div>
                    <button className="button button--secondary" onClick={() => addStatementItem(statementType)} type="button">
                      添加条目
                    </button>
                  </div>

                  {recommendedCodes.length > 0 ? (
                    <div className="chip-row">
                      {recommendedCodes.map((item) => (
                        <span className="chip chip--info" key={item.code}>
                          v1 必需：{item.code}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {formDraft.statements[statementType].items.length > 0 ? (
                    <div className="statement-items">
                      {formDraft.statements[statementType].items.map((item, index) => (
                        <div className="statement-item-row" key={item.id}>
                          <div className="statement-item-row__header">
                            <strong>条目 {index + 1}</strong>
                            <button
                              className="button button--ghost"
                              onClick={() => removeStatementItem(statementType, item.id)}
                              type="button"
                            >
                              删除
                            </button>
                          </div>

                          <div className="statement-item-grid">
                            <div className="field">
                              <label htmlFor={`${item.id}-code`}>科目编码</label>
                              <select
                                className="input"
                                id={`${item.id}-code`}
                                onChange={(event) => updateStatementItem(statementType, item.id, 'code', event.target.value)}
                                value={item.code}
                              >
                                <option value="">选择科目编码</option>
                                {section.lineItems.map((lineItem) => (
                                  <option key={lineItem.code} value={lineItem.code}>
                                    {lineItem.code} · {lineItem.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="field">
                              <label htmlFor={`${item.id}-value`}>数值</label>
                              <input
                                className="input"
                                id={`${item.id}-value`}
                                inputMode="decimal"
                                onChange={(event) => updateStatementItem(statementType, item.id, 'value', event.target.value)}
                                value={item.value}
                              />
                            </div>

                            <div className="field">
                              <label htmlFor={`${item.id}-currency`}>币种</label>
                              <input
                                className="input"
                                id={`${item.id}-currency`}
                                list="import-currency-options"
                                onChange={(event) => updateStatementItem(statementType, item.id, 'currency', event.target.value.toUpperCase())}
                                value={item.currency}
                              />
                            </div>

                            <div className="field">
                              <label htmlFor={`${item.id}-unit-scale`}>单位倍率</label>
                              <input
                                className="input"
                                id={`${item.id}-unit-scale`}
                                inputMode="numeric"
                                list="import-unit-scale-options"
                                onChange={(event) => updateStatementItem(statementType, item.id, 'unitScale', event.target.value)}
                                value={item.unitScale}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <PageMessage
                      description="当前报表分组还没有条目。需要时可点击“添加条目”开始录入。"
                      title={`${section.title}尚未录入`}
                      tone="info"
                    />
                  )}
                </section>
              )
            })}
          </div>
        ) : (
          <div
            aria-labelledby={EDITOR_MODE_TAB_ID.json}
            className="form-grid"
            id={EDITOR_MODE_PANEL_ID.json}
            role="tabpanel"
          >
            <div className="field">
              <label htmlFor="payload">导入载荷 JSON</label>
              <textarea
                className="textarea"
                id="payload"
                onChange={(event) => {
                  setJsonText(event.target.value)
                  setModeError(null)
                }}
                spellCheck={false}
                value={jsonText}
              />
            </div>
            <p className="hint">
              JSON 模式允许直接编辑请求体；只有在结构仍可完整映射回当前表单范围时，才可以切回表单模式。
            </p>
          </div>
        )}

        <div className="inline-actions spacer-top">
          <button className="button" disabled={!canSubmit} onClick={handleSubmit} type="button">
            {submitting ? '正在提交...' : '提交导入'}
          </button>
          <button className="button button--secondary" onClick={handleResetSample} type="button">
            恢复当前模板
          </button>
        </div>
      </section>

      <div className="stack">
        {showRecentAccess ? (
          <RecentAccessPanel
            companies={recentHistory.companies}
            imports={recentHistory.imports}
            onClearCompanies={handleClearRecentCompanies}
            onClearImports={handleClearRecentImports}
            storageAvailable={recentHistory.storageAvailable}
          />
        ) : null}

        <section className="surface surface--soft">
          <p className="eyebrow">当前状态</p>
          <h3>提交前状态</h3>
          <div className="chip-row spacer-top">
            <span className="chip">{summarizeState(mode)}</span>
            <span className={stateTone}>{stateLabel}</span>
          </div>

          {currentSummary ? (
            <ul className="list spacer-top">
              <li>公司名称：{currentSummary.companyName || '未填写'}</li>
              <li>财年：{currentSummary.fiscalYear || '未填写'}</li>
              <li>期末日期：{currentSummary.periodEndDate || '未填写'}</li>
              <li>已录入报表：{currentSummary.statementCount}</li>
              <li>总条目数：{currentSummary.itemCount}</li>
              <li>来源引用：{currentSummary.sourceReference || '未填写'}</li>
            </ul>
          ) : null}
        </section>

        <section className="surface surface--soft">
          <p className="eyebrow">导入前校验</p>
          <h3>v1 必需科目覆盖</h3>
          {missingRequired ? (
            missingRequired.all.length === 0 ? (
              <PageMessage
                description="当前输入已经覆盖 v1 指标计算所需的全部必需科目，可以直接进入提交阶段。"
                title="必需科目已覆盖"
                tone="success"
              />
            ) : (
              <PageMessage
                description="这些缺项可以在前端明确判断，建议先补齐再提交，减少明显无效请求。"
                title="仍有必需科目缺失"
                tone="info"
              >
                <ul className="spacer-top">
                  {STATEMENT_TYPE_ORDER.map((statementType) =>
                    missingRequired.byStatement[statementType].length > 0 ? (
                      <li key={statementType}>
                        {STATEMENT_SECTIONS_BY_TYPE[statementType].title}：
                        {missingRequired.byStatement[statementType].join('、')}
                      </li>
                    ) : null,
                  )}
                </ul>
              </PageMessage>
            )
          ) : (
            <PageMessage
              description="修复当前 JSON 的语法或结构问题后，才能继续检查必需科目覆盖情况。"
              title="暂时无法检查必需科目"
              tone="info"
            />
          )}
        </section>

        <section className="surface">
          <p className="eyebrow">提交后可获取</p>
          <h3>成功响应会返回三个关键 ID</h3>
          <ul className="list">
            <li><code>importId</code> 用于状态追踪。</li>
            <li><code>companyId</code> 用于加载期间列表和比较视图。</li>
            <li><code>periodId</code> 用于打开单期分析页。</li>
          </ul>
        </section>

        {activeIssue ? (
          <PageMessage
            description={activeIssue.message}
            title={activeIssue.title}
            tone={
              activeIssue.title === 'JSON 语法错误' || (mode === 'json' && !jsonDraftResult.ok)
                ? 'error'
                : 'info'
            }
          >
            {activeIssue.details.length > 0 ? (
              <ul className="spacer-top">
                {activeIssue.details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            ) : null}
          </PageMessage>
        ) : (
          <PageMessage
            description="当前编辑内容已通过本地结构检查，可以直接提交到导入接口。"
            title="当前内容可提交"
            tone="success"
          />
        )}

        {submitting ? (
          <PageMessage
            description="后端会依次执行数据校验、事实持久化、指标计算和观察项生成。"
            title="正在提交导入请求"
            tone="info"
          />
        ) : null}

        {result ? (
          <PageMessage
            description={
              <>
                导入 <code>{result.importId}</code> 已受理，当前状态为 <code>{result.status}</code>。
              </>
            }
            title="导入请求已受理"
            tone="success"
            actions={
              <>
                <Link className="button button--secondary" to={`/imports/${result.importId}`}>
                  查看导入状态
                </Link>
                <Link className="button button--secondary" to={`/companies/${result.companyId}`}>
                  打开公司工作台
                </Link>
                <Link className="button button--ghost" to={`/companies/${result.companyId}/analysis/${result.periodId}`}>
                  打开单期分析
                </Link>
              </>
            }
          />
        ) : null}

        {error ? <RequestErrorMessage error={error} /> : null}
      </div>
    </div>
  )
}
