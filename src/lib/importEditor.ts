import type { FinancialStatementImportRequest, StatementType } from '../types/api'
import { DEFAULT_IMPORT_REQUEST } from './samplePayload'

export type ImportEditorMode = 'form' | 'json'

export interface StatementItemDraft {
  code: string
  currency: string
  id: string
  unitScale: string
  value: string
}

export interface StatementSectionDraft {
  items: StatementItemDraft[]
}

export interface ImportFormDraft {
  company: {
    externalCode: string
    name: string
  }
  period: {
    fiscalYear: string
    periodEndDate: string
  }
  source: {
    sourceReference: string
  }
  statements: Record<StatementType, StatementSectionDraft>
}

export interface ImportEditorSummary {
  companyName: string
  fiscalYear: string
  itemCount: number
  periodEndDate: string
  sourceReference: string
  statementCount: number
}

export interface ImportEditorIssue {
  details: string[]
  message: string
  title: string
}

type BuildImportRequestResult =
  | {
      ok: true
      request: FinancialStatementImportRequest
      summary: ImportEditorSummary
    }
  | {
      issue: ImportEditorIssue
      ok: false
      summary: ImportEditorSummary
    }

type ConvertJsonToFormDraftResult =
  | {
      draft: ImportFormDraft
      ok: true
    }
  | {
      issue: ImportEditorIssue
      ok: false
    }

interface StatementSectionDefinition {
  description: string
  lineItems: Array<{
    code: string
    label: string
    requiredForV1?: boolean
  }>
  statementType: StatementType
  title: string
}

const STATEMENT_SECTIONS: StatementSectionDefinition[] = [
  {
    statementType: 'INCOME_STATEMENT',
    title: '利润表',
    description: '录入收入、利润与利润率相关的核心科目。',
    lineItems: [
      { code: 'REVENUE', label: '营业收入', requiredForV1: true },
      { code: 'COGS', label: '营业成本' },
      { code: 'GROSS_PROFIT', label: '毛利润', requiredForV1: true },
      { code: 'OPERATING_INCOME', label: '营业利润', requiredForV1: true },
      { code: 'NET_INCOME', label: '净利润', requiredForV1: true },
    ],
  },
  {
    statementType: 'BALANCE_SHEET',
    title: '资产负债表',
    description: '录入流动性、杠杆与净资产相关的关键科目。',
    lineItems: [
      { code: 'CASH_AND_CASH_EQUIVALENTS', label: '货币资金' },
      { code: 'CURRENT_ASSETS', label: '流动资产', requiredForV1: true },
      { code: 'CURRENT_LIABILITIES', label: '流动负债', requiredForV1: true },
      { code: 'TOTAL_ASSETS', label: '资产总计', requiredForV1: true },
      { code: 'TOTAL_LIABILITIES', label: '负债总计', requiredForV1: true },
      { code: 'SHAREHOLDERS_EQUITY', label: '股东权益', requiredForV1: true },
    ],
  },
  {
    statementType: 'CASH_FLOW_STATEMENT',
    title: '现金流量表',
    description: '当前 v1 只需要经营活动现金流净额这一核心现金流科目。',
    lineItems: [{ code: 'OPERATING_CASH_FLOW', label: '经营活动现金流', requiredForV1: true }],
  },
]

export const STATEMENT_TYPE_ORDER = STATEMENT_SECTIONS.map((section) => section.statementType)

export const STATEMENT_SECTIONS_BY_TYPE = Object.fromEntries(
  STATEMENT_SECTIONS.map((section) => [section.statementType, section]),
) as Record<StatementType, StatementSectionDefinition>

export const CURRENCY_PRESETS = ['CNY', 'USD', 'HKD', 'EUR']
export const UNIT_SCALE_PRESETS = ['1', '1000', '10000', '1000000']

export const REQUIRED_V1_LINE_ITEMS_BY_STATEMENT = Object.fromEntries(
  STATEMENT_SECTIONS.map((section) => [
    section.statementType,
    section.lineItems.filter((item) => item.requiredForV1),
  ]),
) as Record<
  StatementType,
  Array<{
    code: string
    label: string
    requiredForV1?: boolean
  }>
>

export const REQUIRED_V1_LINE_ITEM_CODES = STATEMENT_TYPE_ORDER.flatMap((statementType) =>
  REQUIRED_V1_LINE_ITEMS_BY_STATEMENT[statementType].map((item) => item.code),
)

let statementItemIdCounter = 0

function createStatementItemId() {
  statementItemIdCounter += 1
  return `statement-item-${statementItemIdCounter}`
}

export function createStatementItemDraft(
  value: Partial<Omit<StatementItemDraft, 'id'>> = {},
): StatementItemDraft {
  return {
    id: createStatementItemId(),
    code: value.code ?? '',
    currency: value.currency ?? 'CNY',
    unitScale: value.unitScale ?? '1',
    value: value.value ?? '',
  }
}

export function createEmptyImportFormDraft(): ImportFormDraft {
  return {
    company: {
      externalCode: '',
      name: '',
    },
    period: {
      fiscalYear: '',
      periodEndDate: '',
    },
    source: {
      sourceReference: '',
    },
    statements: {
      INCOME_STATEMENT: { items: [] },
      BALANCE_SHEET: { items: [] },
      CASH_FLOW_STATEMENT: { items: [] },
    },
  }
}

export function createImportFormDraftFromRequest(request: FinancialStatementImportRequest): ImportFormDraft {
  const draft = createEmptyImportFormDraft()

  draft.company.externalCode = request.company.externalCode ?? ''
  draft.company.name = request.company.name
  draft.period.fiscalYear = String(request.period.fiscalYear)
  draft.period.periodEndDate = request.period.periodEndDate
  draft.source.sourceReference = request.source.sourceReference

  for (const statementType of STATEMENT_TYPE_ORDER) {
    const statement = request.statements.find((current) => current.statementType === statementType)
    draft.statements[statementType].items = (statement?.items ?? []).map((item) =>
      createStatementItemDraft({
        code: item.code,
        currency: item.currency,
        unitScale: String(item.unitScale),
        value: String(item.value),
      }),
    )
  }

  return draft
}

export function createDefaultImportFormDraft() {
  return createImportFormDraftFromRequest(DEFAULT_IMPORT_REQUEST)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function buildUnexpectedKeyDetails(
  path: string,
  value: Record<string, unknown>,
  allowedKeys: string[],
): string[] {
  return Object.keys(value)
    .filter((key) => !allowedKeys.includes(key))
    .sort()
    .map((key) => `${path}.${key} 当前不在表单编辑器支持范围内。`)
}

function createIssue(title: string, message: string, details: string[]): ImportEditorIssue {
  return {
    details,
    message,
    title,
  }
}

function normalizeText(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function normalizeNumberish(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value)
  }

  return typeof value === 'string' ? value : ''
}

function isBlankStatementItemDraft(item: StatementItemDraft) {
  return (
    item.code.trim() === '' &&
    item.value.trim() === '' &&
    item.currency.trim() === '' &&
    item.unitScale.trim() === ''
  )
}

function countStatementItems(items: StatementItemDraft[]) {
  return items.filter((item) => !isBlankStatementItemDraft(item)).length
}

function isValidDateInput(value: string) {
  const trimmed = value.trim()
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)

  if (!match) {
    return false
  }

  const normalized = new Date(`${trimmed}T00:00:00Z`).toISOString().slice(0, 10)
  return normalized === trimmed
}

function isKnownLineItemCode(statementType: StatementType, code: string) {
  return STATEMENT_SECTIONS_BY_TYPE[statementType].lineItems.some((item) => item.code === code.trim().toUpperCase())
}

export function getMissingRequiredLineItemCodes(draft: ImportFormDraft) {
  const missingByStatement = Object.fromEntries(
    STATEMENT_TYPE_ORDER.map((statementType) => [statementType, [] as string[]]),
  ) as Record<StatementType, string[]>

  for (const statementType of STATEMENT_TYPE_ORDER) {
    const observedCodes = new Set(
      draft.statements[statementType].items
        .filter((item) => !isBlankStatementItemDraft(item))
        .map((item) => item.code.trim().toUpperCase())
        .filter(Boolean),
    )

    missingByStatement[statementType] = REQUIRED_V1_LINE_ITEMS_BY_STATEMENT[statementType]
      .map((item) => item.code)
      .filter((code) => !observedCodes.has(code))
  }

  return {
    all: STATEMENT_TYPE_ORDER.flatMap((statementType) => missingByStatement[statementType]),
    byStatement: missingByStatement,
  }
}

export function summarizeImportFormDraft(draft: ImportFormDraft): ImportEditorSummary {
  let statementCount = 0
  let itemCount = 0

  for (const statementType of STATEMENT_TYPE_ORDER) {
    const currentItemCount = countStatementItems(draft.statements[statementType].items)
    if (currentItemCount > 0) {
      statementCount += 1
      itemCount += currentItemCount
    }
  }

  return {
    companyName: draft.company.name.trim(),
    fiscalYear: draft.period.fiscalYear.trim(),
    itemCount,
    periodEndDate: draft.period.periodEndDate.trim(),
    sourceReference: draft.source.sourceReference.trim(),
    statementCount,
  }
}

export function buildImportRequestFromFormDraft(draft: ImportFormDraft): BuildImportRequestResult {
  const summary = summarizeImportFormDraft(draft)
  const details: string[] = []

  if (!draft.company.name.trim()) {
    details.push('公司名称不能为空。')
  } else if (draft.company.name.trim().length > 255) {
    details.push('公司名称不能超过 255 个字符。')
  }

  if (draft.company.externalCode.trim().length > 64) {
    details.push('公司外部代码不能超过 64 个字符。')
  }

  if (!draft.period.fiscalYear.trim()) {
    details.push('财年不能为空。')
  } else if (!/^\d+$/.test(draft.period.fiscalYear.trim())) {
    details.push('财年必须是 1900 到 9999 之间的整数。')
  } else {
    const fiscalYear = Number.parseInt(draft.period.fiscalYear.trim(), 10)
    if (fiscalYear < 1900 || fiscalYear > 9999) {
      details.push('财年必须是 1900 到 9999 之间的整数。')
    }
  }

  if (!draft.period.periodEndDate.trim()) {
    details.push('期末日期不能为空。')
  } else if (!isValidDateInput(draft.period.periodEndDate)) {
    details.push('期末日期需使用有效的 YYYY-MM-DD 格式。')
  }

  if (!draft.source.sourceReference.trim()) {
    details.push('来源引用不能为空。')
  } else if (draft.source.sourceReference.trim().length > 255) {
    details.push('来源引用不能超过 255 个字符。')
  }

  let totalItemCount = 0

  for (const statementType of STATEMENT_TYPE_ORDER) {
    const section = STATEMENT_SECTIONS_BY_TYPE[statementType]
    const observedCodes = new Set<string>()

    for (const [index, item] of draft.statements[statementType].items.entries()) {
      if (isBlankStatementItemDraft(item)) {
        continue
      }

      totalItemCount += 1
      const rowPrefix = `${section.title}第 ${index + 1} 行`
      const normalizedCode = item.code.trim().toUpperCase()
      const normalizedCurrency = item.currency.trim().toUpperCase()
      const normalizedValue = item.value.trim()
      const normalizedUnitScale = item.unitScale.trim()

      if (!normalizedCode) {
        details.push(`${rowPrefix}：请选择科目编码。`)
      } else if (!isKnownLineItemCode(statementType, normalizedCode)) {
        details.push(`${rowPrefix}：科目编码不属于当前报表支持范围。`)
      } else if (observedCodes.has(normalizedCode)) {
        details.push(`${rowPrefix}：同一报表中不能重复使用 ${normalizedCode}。`)
      } else {
        observedCodes.add(normalizedCode)
      }

      if (!normalizedValue) {
        details.push(`${rowPrefix}：请输入数值。`)
      } else if (Number.isNaN(Number(normalizedValue))) {
        details.push(`${rowPrefix}：数值必须是有效数字。`)
      }

      if (!normalizedCurrency) {
        details.push(`${rowPrefix}：请输入币种。`)
      } else if (!/^[A-Z]{3}$/.test(normalizedCurrency)) {
        details.push(`${rowPrefix}：币种需为 3 位大写字母。`)
      }

      if (!normalizedUnitScale) {
        details.push(`${rowPrefix}：请输入单位倍率。`)
      } else if (!/^\d+$/.test(normalizedUnitScale) || Number.parseInt(normalizedUnitScale, 10) <= 0) {
        details.push(`${rowPrefix}：单位倍率必须是正整数。`)
      }
    }
  }

  if (totalItemCount === 0) {
    details.push('至少需要录入一个报表条目。')
  }

  const missingRequired = getMissingRequiredLineItemCodes(draft)
  for (const statementType of STATEMENT_TYPE_ORDER) {
    const missingCodes = missingRequired.byStatement[statementType]
    if (missingCodes.length > 0) {
      details.push(
        `${STATEMENT_SECTIONS_BY_TYPE[statementType].title}：缺少 v1 必需科目 ${missingCodes.join('、')}。`,
      )
    }
  }

  if (details.length > 0) {
    return {
      ok: false,
      issue: createIssue(
        '前端校验未通过',
        '请先补全必填项、基础格式和 v1 必需科目后再提交。',
        details,
      ),
      summary,
    }
  }

  const statements = STATEMENT_TYPE_ORDER.flatMap((statementType) => {
    const items = draft.statements[statementType].items
      .filter((item) => !isBlankStatementItemDraft(item))
      .map((item) => ({
        code: item.code.trim().toUpperCase(),
        currency: item.currency.trim().toUpperCase(),
        unitScale: Number.parseInt(item.unitScale.trim(), 10),
        value: Number(item.value.trim()),
      }))

    if (items.length === 0) {
      return []
    }

    return [{ statementType, items }]
  })

  const request: FinancialStatementImportRequest = {
    company: {
      name: draft.company.name.trim(),
    },
    period: {
      periodType: 'ANNUAL',
      fiscalYear: Number.parseInt(draft.period.fiscalYear.trim(), 10),
      periodEndDate: draft.period.periodEndDate.trim(),
    },
    source: {
      sourceReference: draft.source.sourceReference.trim(),
      sourceType: 'MANUAL_JSON',
    },
    statements,
  }

  const externalCode = draft.company.externalCode.trim()
  if (externalCode) {
    request.company.externalCode = externalCode
  }

  return {
    ok: true,
    request,
    summary,
  }
}

export function serializeImportFormDraft(draft: ImportFormDraft) {
  const payload = {
    company: {
      externalCode: draft.company.externalCode,
      name: draft.company.name,
    },
    period: {
      fiscalYear: draft.period.fiscalYear,
      periodEndDate: draft.period.periodEndDate,
      periodType: 'ANNUAL',
    },
    source: {
      sourceReference: draft.source.sourceReference,
      sourceType: 'MANUAL_JSON',
    },
    statements: STATEMENT_TYPE_ORDER.flatMap((statementType) => {
      const items = draft.statements[statementType].items.map((item) => ({
        code: item.code,
        currency: item.currency,
        unitScale: item.unitScale,
        value: item.value,
      }))

      if (items.length === 0) {
        return []
      }

      return [{ items, statementType }]
    }),
  }

  return JSON.stringify(payload, null, 2)
}

export function tryConvertJsonToFormDraft(input: string): ConvertJsonToFormDraftResult {
  let parsed: unknown

  try {
    parsed = JSON.parse(input)
  } catch {
    return {
      ok: false,
      issue: createIssue('JSON 语法错误', '当前 JSON 存在语法错误，请先修复后再继续。', [
        '请先修复 JSON 语法错误，再切回表单模式或重新提交。',
      ]),
    }
  }

  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      issue: createIssue('JSON 结构校验未通过', '当前 JSON 结构与导入请求要求不一致。', [
        '导入载荷的顶层结构必须是对象。',
      ]),
    }
  }

  const topLevelDetails = buildUnexpectedKeyDetails('payload', parsed, [
    'company',
    'period',
    'source',
    'statements',
  ])

  if (topLevelDetails.length > 0) {
    return {
      ok: false,
      issue: createIssue('JSON 结构超出表单范围', '当前 JSON 超出了表单编辑器支持范围。', topLevelDetails),
    }
  }

  const company = parsed.company
  const period = parsed.period
  const statements = parsed.statements
  const source = parsed.source

  if (!isPlainObject(company) || !isPlainObject(period) || !Array.isArray(statements) || !isPlainObject(source)) {
    return {
      ok: false,
      issue: createIssue('JSON 结构校验未通过', '当前 JSON 结构与导入请求要求不一致。', [
        '载荷必须包含 company、period、statements、source 四个顶层结构。',
      ]),
    }
  }

  const companyExtraDetails = buildUnexpectedKeyDetails('company', company, ['externalCode', 'name'])
  const periodExtraDetails = buildUnexpectedKeyDetails('period', period, [
    'fiscalQuarter',
    'fiscalYear',
    'periodEndDate',
    'periodType',
  ])
  const sourceExtraDetails = buildUnexpectedKeyDetails('source', source, ['sourceReference', 'sourceType'])

  const structureDetails = [...companyExtraDetails, ...periodExtraDetails, ...sourceExtraDetails]
  if (structureDetails.length > 0) {
    return {
      ok: false,
      issue: createIssue('JSON 结构超出表单范围', '当前 JSON 超出了表单编辑器支持范围。', structureDetails),
    }
  }

  if (period.periodType !== 'ANNUAL') {
    return {
      ok: false,
      issue: createIssue('JSON 结构超出表单范围', '当前 JSON 超出了表单编辑器支持范围。', [
        '表单编辑器当前仅支持 period.periodType = ANNUAL。',
      ]),
    }
  }

  if ('fiscalQuarter' in period && period.fiscalQuarter !== null && period.fiscalQuarter !== undefined) {
    return {
      ok: false,
      issue: createIssue('JSON 结构超出表单范围', '当前 JSON 超出了表单编辑器支持范围。', [
        '年度导入不支持 fiscalQuarter。',
      ]),
    }
  }

  if (source.sourceType !== 'MANUAL_JSON') {
    return {
      ok: false,
      issue: createIssue('JSON 结构超出表单范围', '当前 JSON 超出了表单编辑器支持范围。', [
        '表单编辑器当前仅支持 source.sourceType = MANUAL_JSON。',
      ]),
    }
  }

  const draft = createEmptyImportFormDraft()
  draft.company.externalCode = normalizeText(company.externalCode)
  draft.company.name = normalizeText(company.name)
  draft.period.fiscalYear = normalizeNumberish(period.fiscalYear)
  draft.period.periodEndDate = normalizeText(period.periodEndDate)
  draft.source.sourceReference = normalizeText(source.sourceReference)

  const observedStatementTypes = new Set<string>()

  for (const [statementIndex, statement] of statements.entries()) {
    if (!isPlainObject(statement)) {
      return {
        ok: false,
        issue: createIssue('JSON 结构校验未通过', '当前 JSON 结构与导入请求要求不一致。', [
          `statements[${statementIndex}] 必须是对象。`,
        ]),
      }
    }

    const statementDetails = buildUnexpectedKeyDetails(`statements[${statementIndex}]`, statement, [
      'items',
      'statementType',
    ])

    if (statementDetails.length > 0) {
      return {
        ok: false,
        issue: createIssue('JSON 结构超出表单范围', '当前 JSON 超出了表单编辑器支持范围。', statementDetails),
      }
    }

    const statementType = statement.statementType
    if (typeof statementType !== 'string' || !STATEMENT_TYPE_ORDER.includes(statementType as StatementType)) {
      return {
        ok: false,
        issue: createIssue('JSON 结构超出表单范围', '当前 JSON 超出了表单编辑器支持范围。', [
          `statements[${statementIndex}].statementType 不在表单支持范围内。`,
        ]),
      }
    }

    if (observedStatementTypes.has(statementType)) {
      return {
        ok: false,
        issue: createIssue('JSON 结构超出表单范围', '当前 JSON 超出了表单编辑器支持范围。', [
          `statementType ${statementType} 在 JSON 中重复出现，无法映射回单一表单分组。`,
        ]),
      }
    }

    observedStatementTypes.add(statementType)

    if (!Array.isArray(statement.items)) {
      return {
        ok: false,
        issue: createIssue('JSON 结构校验未通过', '当前 JSON 结构与导入请求要求不一致。', [
          `statements[${statementIndex}].items 必须是数组。`,
        ]),
      }
    }

    const convertedItems = []

    for (const [itemIndex, item] of statement.items.entries()) {
      if (!isPlainObject(item)) {
        return {
          ok: false,
          issue: createIssue('JSON 结构校验未通过', '当前 JSON 结构与导入请求要求不一致。', [
            `statements[${statementIndex}].items[${itemIndex}] 必须是对象。`,
          ]),
        }
      }

      const itemDetails = buildUnexpectedKeyDetails(
        `statements[${statementIndex}].items[${itemIndex}]`,
        item,
        ['code', 'currency', 'unitScale', 'value'],
      )

      if (itemDetails.length > 0) {
        return {
          ok: false,
          issue: createIssue('JSON 结构超出表单范围', '当前 JSON 超出了表单编辑器支持范围。', itemDetails),
        }
      }

      const code = normalizeText(item.code).trim().toUpperCase()
      if (code && !isKnownLineItemCode(statementType as StatementType, code)) {
        return {
          ok: false,
          issue: createIssue('JSON 结构超出表单范围', '当前 JSON 超出了表单编辑器支持范围。', [
            `statements[${statementIndex}].items[${itemIndex}].code 不属于 ${statementType} 可选范围。`,
          ]),
        }
      }

      if (
        item.value !== undefined &&
        typeof item.value !== 'string' &&
        !(typeof item.value === 'number' && Number.isFinite(item.value))
      ) {
        return {
          ok: false,
          issue: createIssue('JSON 结构校验未通过', '当前 JSON 结构与导入请求要求不一致。', [
            `statements[${statementIndex}].items[${itemIndex}].value 必须是数字或字符串。`,
          ]),
        }
      }

      if (item.currency !== undefined && typeof item.currency !== 'string') {
        return {
          ok: false,
          issue: createIssue('JSON 结构校验未通过', '当前 JSON 结构与导入请求要求不一致。', [
            `statements[${statementIndex}].items[${itemIndex}].currency 必须是字符串。`,
          ]),
        }
      }

      if (
        item.unitScale !== undefined &&
        typeof item.unitScale !== 'string' &&
        !(typeof item.unitScale === 'number' && Number.isFinite(item.unitScale))
      ) {
        return {
          ok: false,
          issue: createIssue('JSON 结构校验未通过', '当前 JSON 结构与导入请求要求不一致。', [
            `statements[${statementIndex}].items[${itemIndex}].unitScale 必须是数字或字符串。`,
          ]),
        }
      }

      convertedItems.push(
        createStatementItemDraft({
          code: normalizeText(item.code),
          currency: normalizeText(item.currency),
          unitScale: normalizeNumberish(item.unitScale),
          value: normalizeNumberish(item.value),
        }),
      )
    }

    draft.statements[statementType as StatementType].items = convertedItems
  }

  return {
    draft,
    ok: true,
  }
}
