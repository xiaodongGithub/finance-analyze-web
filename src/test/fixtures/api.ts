import type {
  ApiErrorResponse,
  CompanyAnalysisComparisonView,
  CompanyPeriodAnalysisView,
  CompanyPeriodListView,
  FinancialStatementImportAcceptedResponse,
  FinancialStatementImportStatusResponse,
} from '../../types/api'

export const importAcceptedResponseFixture: FinancialStatementImportAcceptedResponse = {
  importId: 101,
  companyId: 1,
  periodId: 20231231,
  status: 'PROCESSING',
}

export const importStatusResponseFixture: FinancialStatementImportStatusResponse = {
  importId: 101,
  companyId: 1,
  periodId: 20231231,
  status: 'SUCCEEDED',
  sourceType: 'MANUAL_JSON',
  sourceReference: 'manual://sample-import',
  message: '导入成功，已生成指标与观察项。',
  resultDetails: {
    metricsGenerated: 8,
    observationsGenerated: 2,
  },
  rawPayload: {
    company: {
      name: '示例企业',
    },
  },
  createdAt: '2026-04-18T10:00:00Z',
  completedAt: '2026-04-18T10:00:03Z',
}

export const companyPeriodListFixture: CompanyPeriodListView = {
  company: {
    companyId: 1,
    externalCode: 'DEMO-001',
    name: '示例企业',
  },
  periods: [
    {
      periodId: 20231231,
      periodType: 'ANNUAL',
      fiscalYear: 2023,
      periodEndDate: '2023-12-31',
    },
  ],
}

export const companyPeriodAnalysisFixture: CompanyPeriodAnalysisView = {
  company: {
    companyId: 1,
    externalCode: 'DEMO-001',
    name: '示例企业',
  },
  period: {
    periodId: 20231231,
    periodType: 'ANNUAL',
    fiscalYear: 2023,
    periodEndDate: '2023-12-31',
  },
  factsSummary: {
    factCount: 4,
    facts: [
      {
        statementType: 'INCOME_STATEMENT',
        lineItemCode: 'REVENUE',
        lineItemLabel: '营业收入',
        lineItemDescription: '当期营业收入',
        amountValue: 120000000,
        currency: 'CNY',
        unitScale: 1,
      },
      {
        statementType: 'BALANCE_SHEET',
        lineItemCode: 'TOTAL_ASSETS',
        lineItemLabel: '资产总计',
        lineItemDescription: '期末资产总额',
        amountValue: 360000000,
        currency: 'CNY',
        unitScale: 1,
      },
    ],
  },
  metrics: [
    {
      metricCode: 'GROSS_MARGIN',
      metricLabel: '毛利率',
      formula: '(收入-成本)/收入',
      metricValue: 0.38,
      calculationVersion: 'v1',
      computedAt: '2026-04-18T10:00:04Z',
    },
    {
      metricCode: 'CURRENT_RATIO',
      metricLabel: '流动比率',
      formula: '流动资产/流动负债',
      metricValue: 1.68,
      calculationVersion: 'v1',
      computedAt: '2026-04-18T10:00:04Z',
    },
  ],
  observations: [
    {
      severity: 'WARNING',
      observationCode: 'MARGIN_PRESSURE',
      message: '毛利率较去年有所下降。',
      evidence: {
        currentValue: 0.38,
        priorValue: 0.42,
      },
    },
  ],
  analysisRun: {
    analysisRunId: 77,
    runType: 'FULL',
    ruleVersion: '2026.04',
    createdAt: '2026-04-18T10:00:05Z',
  },
}

export const companyComparisonFixture: CompanyAnalysisComparisonView = {
  company: {
    companyId: 1,
    externalCode: 'DEMO-001',
    name: '示例企业',
  },
  periods: [
    {
      period: {
        periodId: 20231231,
        periodType: 'ANNUAL',
        fiscalYear: 2023,
        periodEndDate: '2023-12-31',
      },
      priorPeriodId: 20221231,
      metrics: [
        {
          metricCode: 'GROSS_MARGIN',
          metricLabel: '毛利率',
          formula: '(收入-成本)/收入',
          metricValue: 0.38,
          priorMetricValue: 0.42,
          deltaValue: -0.04,
          deltaStatus: 'CALCULATED',
        },
      ],
      observations: [
        {
          severity: 'WARNING',
          observationCode: 'MARGIN_PRESSURE',
          message: '毛利率同比下降。',
          evidence: null,
        },
      ],
      analysisRun: {
        analysisRunId: 77,
        runType: 'FULL',
        ruleVersion: '2026.04',
        createdAt: '2026-04-18T10:00:05Z',
      },
    },
  ],
}

export const apiValidationErrorFixture: ApiErrorResponse = {
  timestamp: '2026-04-18T10:00:02Z',
  status: 400,
  error: 'Bad Request',
  code: 'IMPORT_VALIDATION_FAILED',
  message: '导入参数校验失败。',
  path: '/api/v1/imports/financial-statements',
  details: [
    {
      field: 'period.fiscalYear',
      message: '不能为空。',
    },
  ],
}
