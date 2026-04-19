import type { DeltaStatus, MetricCode, ObservationSeverity } from '../types/api'

const currencyFormatters = new Map<string, Intl.NumberFormat>()
const ratioFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const signedRatioFormat = new Intl.NumberFormat('en-US', {
  signDisplay: 'always',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const percentFormat = new Intl.NumberFormat('en-US', {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
const numberFormat = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
})
const dateFormat = new Intl.DateTimeFormat('zh-CN', {
  dateStyle: 'medium',
})
const dateTimeFormat = new Intl.DateTimeFormat('zh-CN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})
const percentMetricCodes = new Set<MetricCode>([
  'REVENUE_GROWTH',
  'GROSS_MARGIN',
  'OPERATING_MARGIN',
  'NET_MARGIN',
  'DEBT_RATIO',
  'RETURN_ON_EQUITY',
])

export function formatDate(value?: string | null) {
  if (!value) {
    return '—'
  }

  return dateFormat.format(new Date(value))
}

export function formatDateTime(value?: string | null) {
  if (!value) {
    return '—'
  }

  return dateTimeFormat.format(new Date(value))
}

export function formatAmount(value: number, currency = 'CNY') {
  const formatter =
    currencyFormatters.get(currency) ||
    new Intl.NumberFormat('zh-CN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    })

  currencyFormatters.set(currency, formatter)
  return formatter.format(value)
}

export function formatCompactNumber(value: number) {
  return numberFormat.format(value)
}

export function formatMetricValue(metricCode: MetricCode, value: number) {
  if (percentMetricCodes.has(metricCode)) {
    return percentFormat.format(value)
  }

  return `${ratioFormat.format(value)}x`
}

export function formatMetricDelta(
  metricCode: MetricCode,
  deltaValue: number | null,
  deltaStatus: DeltaStatus,
) {
  if (deltaStatus !== 'CALCULATED' || deltaValue === null) {
    return deltaStatus === 'NO_PRIOR_PERIOD' ? '无法计算：无上期期间' : '无法计算：上期指标缺失'
  }

  if (percentMetricCodes.has(metricCode)) {
    return `${signedRatioFormat.format(deltaValue * 100)} 个百分点`
  }

  return `${signedRatioFormat.format(deltaValue)}x`
}

export function formatDeltaStatus(status: DeltaStatus) {
  if (status === 'CALCULATED') {
    return '可直接比较'
  }

  if (status === 'NO_PRIOR_PERIOD') {
    return '无可比上期'
  }

  return '上期指标缺失'
}

export function formatImportSourceType(sourceType: string) {
  if (sourceType === 'MANUAL_JSON') {
    return '手动 JSON'
  }

  return prettyCode(sourceType)
}

export function formatObservationSeverity(severity: ObservationSeverity) {
  if (severity === 'CRITICAL') {
    return '严重'
  }

  if (severity === 'WARNING') {
    return '警告'
  }

  return '提示'
}

export function formatPeriodType(periodType: string, fiscalQuarter?: number | null) {
  if (periodType === 'ANNUAL') {
    return '年度'
  }

  return fiscalQuarter ? `Q${fiscalQuarter}` : '季度'
}

export function formatPeriodLabel(
  fiscalYear: number,
  periodType: string,
  fiscalQuarter?: number | null,
) {
  const typeLabel = formatPeriodType(periodType, fiscalQuarter)
  return periodType === 'ANNUAL' ? `${fiscalYear} 年${typeLabel}` : `${fiscalYear} 年 ${typeLabel}`
}

export function formatStatementType(statementType: string) {
  if (statementType === 'INCOME_STATEMENT') {
    return '利润表'
  }

  if (statementType === 'BALANCE_SHEET') {
    return '资产负债表'
  }

  if (statementType === 'CASH_FLOW_STATEMENT') {
    return '现金流量表'
  }

  return prettyCode(statementType)
}

export function severityTone(severity: ObservationSeverity) {
  if (severity === 'CRITICAL') {
    return 'chip chip--danger'
  }

  if (severity === 'WARNING') {
    return 'chip chip--info'
  }

  return 'chip'
}

export function prettyCode(value: string) {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}
