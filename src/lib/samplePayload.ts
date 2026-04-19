import type { FinancialStatementImportRequest } from '../types/api'

export interface ImportTemplateDefinition {
  description: string
  id: string
  name: string
  request: FinancialStatementImportRequest
}

export const COMPLETE_ANNUAL_IMPORT_REQUEST: FinancialStatementImportRequest = {
  company: {
    externalCode: '600519',
    name: 'Example Co',
  },
  period: {
    periodType: 'ANNUAL',
    fiscalYear: 2025,
    periodEndDate: '2025-12-31',
  },
  statements: [
    {
      statementType: 'INCOME_STATEMENT',
      items: [
        { code: 'REVENUE', value: 900000, currency: 'CNY', unitScale: 1 },
        { code: 'GROSS_PROFIT', value: 250000, currency: 'CNY', unitScale: 1 },
        { code: 'OPERATING_INCOME', value: 60000, currency: 'CNY', unitScale: 1 },
        { code: 'NET_INCOME', value: 50000, currency: 'CNY', unitScale: 1 },
      ],
    },
    {
      statementType: 'BALANCE_SHEET',
      items: [
        { code: 'CURRENT_ASSETS', value: 700000, currency: 'CNY', unitScale: 1 },
        { code: 'CURRENT_LIABILITIES', value: 800000, currency: 'CNY', unitScale: 1 },
        { code: 'TOTAL_ASSETS', value: 2000000, currency: 'CNY', unitScale: 1 },
        { code: 'TOTAL_LIABILITIES', value: 1500000, currency: 'CNY', unitScale: 1 },
        { code: 'SHAREHOLDERS_EQUITY', value: 500000, currency: 'CNY', unitScale: 1 },
      ],
    },
    {
      statementType: 'CASH_FLOW_STATEMENT',
      items: [
        { code: 'OPERATING_CASH_FLOW', value: 10000, currency: 'CNY', unitScale: 1 },
      ],
    },
  ],
  source: {
    sourceType: 'MANUAL_JSON',
    sourceReference: 'sample-2025-risky-case',
  },
}

export const MINIMAL_V1_IMPORT_REQUEST: FinancialStatementImportRequest = {
  company: {
    externalCode: 'AAPL',
    name: 'Example Co Minimal',
  },
  period: {
    periodType: 'ANNUAL',
    fiscalYear: 2024,
    periodEndDate: '2024-12-31',
  },
  statements: [
    {
      statementType: 'INCOME_STATEMENT',
      items: [
        { code: 'REVENUE', value: 1000000, currency: 'USD', unitScale: 1 },
        { code: 'GROSS_PROFIT', value: 420000, currency: 'USD', unitScale: 1 },
        { code: 'OPERATING_INCOME', value: 210000, currency: 'USD', unitScale: 1 },
        { code: 'NET_INCOME', value: 180000, currency: 'USD', unitScale: 1 },
      ],
    },
    {
      statementType: 'BALANCE_SHEET',
      items: [
        { code: 'CURRENT_ASSETS', value: 650000, currency: 'USD', unitScale: 1 },
        { code: 'CURRENT_LIABILITIES', value: 360000, currency: 'USD', unitScale: 1 },
        { code: 'TOTAL_ASSETS', value: 2200000, currency: 'USD', unitScale: 1 },
        { code: 'TOTAL_LIABILITIES', value: 1100000, currency: 'USD', unitScale: 1 },
        { code: 'SHAREHOLDERS_EQUITY', value: 900000, currency: 'USD', unitScale: 1 },
      ],
    },
    {
      statementType: 'CASH_FLOW_STATEMENT',
      items: [
        { code: 'OPERATING_CASH_FLOW', value: 230000, currency: 'USD', unitScale: 1 },
      ],
    },
  ],
  source: {
    sourceType: 'MANUAL_JSON',
    sourceReference: 'template-minimal-v1',
  },
}

export const IMPORT_TEMPLATES: ImportTemplateDefinition[] = [
  {
    id: 'complete-annual',
    name: '完整年度模板',
    description: '覆盖三张报表与更多常见科目，适合先跑通整条导入主路径。',
    request: COMPLETE_ANNUAL_IMPORT_REQUEST,
  },
  {
    id: 'minimal-v1',
    name: '最小指标模板',
    description: '仅保留 v1 指标计算所需的必需科目，适合快速验证最小可用导入。',
    request: MINIMAL_V1_IMPORT_REQUEST,
  },
]

export const DEFAULT_IMPORT_REQUEST = IMPORT_TEMPLATES[0].request
export const DEFAULT_IMPORT_PAYLOAD = JSON.stringify(DEFAULT_IMPORT_REQUEST, null, 2)
