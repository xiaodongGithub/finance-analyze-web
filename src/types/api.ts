export interface ApiErrorDetail {
  field: string
  message: string
}

export interface ApiErrorResponse {
  timestamp: string
  status: number
  error: string
  code: string
  message: string
  path: string
  details: ApiErrorDetail[]
}

export type StatementType =
  | 'INCOME_STATEMENT'
  | 'BALANCE_SHEET'
  | 'CASH_FLOW_STATEMENT'

export type ReportingPeriodType = 'ANNUAL' | 'QUARTERLY'
export type ImportSourceType = 'MANUAL_JSON'

export interface ImportCompanyRequest {
  externalCode?: string
  name: string
}

export interface ImportPeriodRequest {
  periodType: ReportingPeriodType
  fiscalYear: number
  fiscalQuarter?: number | null
  periodEndDate: string
}

export interface ImportStatementItemRequest {
  code: string
  value: number
  currency: string
  unitScale: number
}

export interface ImportStatementRequest {
  statementType: StatementType
  items: ImportStatementItemRequest[]
}

export interface ImportSourceRequest {
  sourceType: ImportSourceType
  sourceReference: string
}

export interface FinancialStatementImportRequest {
  company: ImportCompanyRequest
  period: ImportPeriodRequest
  statements: ImportStatementRequest[]
  source: ImportSourceRequest
}

export interface FinancialStatementImportAcceptedResponse {
  importId: number
  companyId: number
  periodId: number
  status: string
}

export interface FinancialStatementImportStatusResponse {
  importId: number
  companyId: number
  periodId: number
  status: string
  sourceType: string
  sourceReference: string
  message: string | null
  resultDetails: Record<string, unknown> | null
  rawPayload: unknown
  createdAt: string
  completedAt: string | null
}

export interface CompanyView {
  companyId: number
  externalCode?: string | null
  name: string
}

export interface PeriodView {
  periodId: number
  periodType: ReportingPeriodType
  fiscalYear: number
  fiscalQuarter?: number | null
  periodEndDate: string
  restated?: boolean | null
}

export interface CompanyPeriodListView {
  company: CompanyView
  periods: PeriodView[]
}

export type MetricCode =
  | 'REVENUE_GROWTH'
  | 'GROSS_MARGIN'
  | 'OPERATING_MARGIN'
  | 'NET_MARGIN'
  | 'DEBT_RATIO'
  | 'CURRENT_RATIO'
  | 'RETURN_ON_EQUITY'
  | 'OPERATING_CASH_FLOW_TO_NET_INCOME'

export interface FactView {
  statementType: StatementType
  lineItemCode: string
  lineItemLabel: string
  lineItemDescription: string
  amountValue: number
  currency: string
  unitScale: number
}

export interface MetricView {
  metricCode: MetricCode
  metricLabel: string
  formula: string
  metricValue: number
  calculationVersion: string
  computedAt: string
}

export type ObservationSeverity = 'INFO' | 'WARNING' | 'CRITICAL'
export type DeltaStatus = 'CALCULATED' | 'NO_PRIOR_PERIOD' | 'MISSING_PRIOR_METRIC'

export interface ObservationView {
  severity: ObservationSeverity
  observationCode: string
  message: string
  evidence: unknown
}

export interface AnalysisRunView {
  analysisRunId: number
  runType: string
  ruleVersion: string
  createdAt: string
}

export interface CompanyPeriodAnalysisView {
  company: CompanyView
  period: PeriodView
  factsSummary: {
    factCount: number
    facts: FactView[]
  }
  metrics: MetricView[]
  observations: ObservationView[]
  analysisRun: AnalysisRunView
}

export interface MetricComparisonView {
  metricCode: MetricCode
  metricLabel: string
  formula: string
  metricValue: number
  priorMetricValue: number | null
  deltaValue: number | null
  deltaStatus: DeltaStatus
}

export interface PeriodComparisonView {
  period: PeriodView
  priorPeriodId: number | null
  metrics: MetricComparisonView[]
  observations: ObservationView[]
  analysisRun: AnalysisRunView
}

export interface CompanyAnalysisComparisonView {
  company: CompanyView
  periods: PeriodComparisonView[]
}
