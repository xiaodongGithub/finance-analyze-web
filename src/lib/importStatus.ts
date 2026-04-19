import { formatCompactNumber, formatPeriodType, prettyCode } from './formatters'

export type ImportStatusCategory = 'failure' | 'processing' | 'success' | 'unknown'

interface ImportSummaryItem {
  key: string
  label: string
  value: string
}

const SUCCESS_STATUSES = new Set(['SUCCEEDED', 'SUCCESS', 'COMPLETED', 'ANALYSIS_COMPLETED'])
const PROCESSING_STATUSES = new Set(['PENDING', 'PROCESSING', 'RUNNING', 'ACCEPTED', 'QUEUED'])
const FAILURE_STATUSES = new Set(['FAILED', 'ERROR', 'REJECTED', 'CANCELLED'])

const DETAIL_LABELS: Record<string, string> = {
  analysisRunsGenerated: '生成分析运行',
  completedFacts: '已完成事实',
  failedItems: '失败条目',
  factsPersisted: '写入事实',
  metricsGenerated: '生成指标',
  observationsGenerated: '生成观察项',
  rejectedItems: '拒绝条目',
  skippedItems: '跳过条目',
  warnings: '警告数量',
}

function normalizeStatus(value?: string | null) {
  return value?.trim().toUpperCase() ?? ''
}

function formatPrimitiveValue(value: boolean | number | string) {
  if (typeof value === 'number') {
    return formatCompactNumber(value)
  }

  if (typeof value === 'boolean') {
    return value ? '是' : '否'
  }

  return value
}

function toSummaryLabel(key: string) {
  return DETAIL_LABELS[key] ?? prettyCode(key)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function getImportStatusCategory(status?: string | null): ImportStatusCategory {
  const normalized = normalizeStatus(status)

  if (SUCCESS_STATUSES.has(normalized)) {
    return 'success'
  }

  if (PROCESSING_STATUSES.has(normalized)) {
    return 'processing'
  }

  if (FAILURE_STATUSES.has(normalized)) {
    return 'failure'
  }

  return 'unknown'
}

export function formatImportStatusLabel(status?: string | null) {
  const normalized = normalizeStatus(status)

  if (
    normalized === 'SUCCEEDED' ||
    normalized === 'SUCCESS' ||
    normalized === 'COMPLETED' ||
    normalized === 'ANALYSIS_COMPLETED'
  ) {
    return '已完成'
  }

  if (normalized === 'PENDING') {
    return '待处理'
  }

  if (normalized === 'PROCESSING' || normalized === 'RUNNING' || normalized === 'ACCEPTED' || normalized === 'QUEUED') {
    return '处理中'
  }

  if (normalized === 'FAILED' || normalized === 'ERROR') {
    return '处理失败'
  }

  if (normalized === 'REJECTED') {
    return '已拒绝'
  }

  if (normalized === 'CANCELLED') {
    return '已取消'
  }

  return normalized ? prettyCode(normalized) : '未知状态'
}

export function importStatusChipTone(category: ImportStatusCategory) {
  if (category === 'success') {
    return 'chip chip--success'
  }

  if (category === 'failure') {
    return 'chip chip--danger'
  }

  if (category === 'processing') {
    return 'chip chip--info'
  }

  return 'chip'
}

export function importStatusMessageTone(category: ImportStatusCategory): 'error' | 'info' | 'success' {
  if (category === 'success') {
    return 'success'
  }

  if (category === 'failure') {
    return 'error'
  }

  return 'info'
}

export function shouldAutoRefreshImportStatus(status?: string | null) {
  return getImportStatusCategory(status) === 'processing'
}

export function getImportStatusHeadline(category: ImportStatusCategory) {
  if (category === 'success') {
    return {
      description: '导入已经完成，可以继续前往公司工作台或单期分析页面。',
      title: '导入处理完成',
    }
  }

  if (category === 'processing') {
    return {
      description: '导入仍在处理中。页面会每 5 秒自动刷新一次，你也可以手动立即刷新。',
      title: '导入仍在处理中',
    }
  }

  if (category === 'failure') {
    return {
      description: '导入没有成功完成，请优先检查后端返回说明、结果摘要和原始载荷。',
      title: '导入处理失败',
    }
  }

  return {
    description: '当前状态未命中预设分类，请结合下方结果详情和原始载荷一起判断。',
    title: '导入状态待确认',
  }
}

export function summarizeImportResultDetails(resultDetails: Record<string, unknown> | null) {
  if (!resultDetails || Object.keys(resultDetails).length === 0) {
    return [] as ImportSummaryItem[]
  }

  return Object.entries(resultDetails)
    .flatMap(([key, value]) => {
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        return [
          {
            key,
            label: toSummaryLabel(key),
            value: formatPrimitiveValue(value),
          },
        ]
      }

      if (Array.isArray(value)) {
        return [
          {
            key,
            label: toSummaryLabel(key),
            value: `${formatCompactNumber(value.length)} 项`,
          },
        ]
      }

      if (isPlainObject(value)) {
        return [
          {
            key,
            label: toSummaryLabel(key),
            value: `${formatCompactNumber(Object.keys(value).length)} 个字段`,
          },
        ]
      }

      return []
    })
    .slice(0, 6)
}

export function summarizeImportRawPayload(rawPayload: unknown) {
  if (!isPlainObject(rawPayload)) {
    return [] as ImportSummaryItem[]
  }

  const summary: ImportSummaryItem[] = []
  const company = isPlainObject(rawPayload.company) ? rawPayload.company : null
  const period = isPlainObject(rawPayload.period) ? rawPayload.period : null
  const source = isPlainObject(rawPayload.source) ? rawPayload.source : null
  const statements = Array.isArray(rawPayload.statements) ? rawPayload.statements : []

  if (typeof company?.name === 'string' && company.name.trim()) {
    summary.push({ key: 'company.name', label: '公司名称', value: company.name })
  }

  if (typeof company?.externalCode === 'string' && company.externalCode.trim()) {
    summary.push({ key: 'company.externalCode', label: '外部代码', value: company.externalCode })
  }

  if (typeof period?.fiscalYear === 'number' || typeof period?.fiscalYear === 'string') {
    summary.push({
      key: 'period.fiscalYear',
      label: '财年',
      value: String(period.fiscalYear),
    })
  }

  if (typeof period?.periodType === 'string' && period.periodType.trim()) {
    summary.push({
      key: 'period.periodType',
      label: '期间类型',
      value: formatPeriodType(period.periodType, null),
    })
  }

  if (typeof period?.periodEndDate === 'string' && period.periodEndDate.trim()) {
    summary.push({
      key: 'period.periodEndDate',
      label: '期末日期',
      value: period.periodEndDate,
    })
  }

  if (typeof source?.sourceReference === 'string' && source.sourceReference.trim()) {
    summary.push({
      key: 'source.sourceReference',
      label: '来源引用',
      value: source.sourceReference,
    })
  }

  if (statements.length > 0) {
    summary.push({
      key: 'statements.length',
      label: '报表数',
      value: formatCompactNumber(statements.length),
    })

    const itemCount = statements.reduce((count, statement) => {
      if (!isPlainObject(statement) || !Array.isArray(statement.items)) {
        return count
      }

      return count + statement.items.length
    }, 0)

    summary.push({
      key: 'statements.items.length',
      label: '总条目数',
      value: formatCompactNumber(itemCount),
    })
  }

  return summary
}
