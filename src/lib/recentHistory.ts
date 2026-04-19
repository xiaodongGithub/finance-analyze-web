const RECENT_HISTORY_STORAGE_KEY = 'finance-analyze-web.recent-history.v1'
const MAX_RECENT_ITEMS = 5

export interface RecentImportRecord {
  companyId?: number
  companyName?: string
  importId: number
  lastViewedAt: string
  periodId?: number
  sourceReference?: string
  status?: string
}

export interface RecentCompanyRecord {
  companyId: number
  externalCode?: string
  lastImportId?: number
  lastViewedAt: string
  latestPeriodId?: number
  name?: string
  periodCount?: number
}

interface RecentHistoryPayload {
  companies: RecentCompanyRecord[]
  imports: RecentImportRecord[]
}

export interface RecentHistoryState extends RecentHistoryPayload {
  storageAvailable: boolean
}

const EMPTY_HISTORY_PAYLOAD: RecentHistoryPayload = {
  companies: [],
  imports: [],
}

function canUseStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function toOptionalNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function toOptionalString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function sanitizeRecentImportRecord(value: unknown): RecentImportRecord | null {
  if (!isRecord(value)) {
    return null
  }

  const importId = toOptionalNumber(value.importId)

  if (!importId) {
    return null
  }

  return {
    companyId: toOptionalNumber(value.companyId),
    companyName: toOptionalString(value.companyName),
    importId,
    lastViewedAt: toOptionalString(value.lastViewedAt) ?? new Date().toISOString(),
    periodId: toOptionalNumber(value.periodId),
    sourceReference: toOptionalString(value.sourceReference),
    status: toOptionalString(value.status),
  }
}

function sanitizeRecentCompanyRecord(value: unknown): RecentCompanyRecord | null {
  if (!isRecord(value)) {
    return null
  }

  const companyId = toOptionalNumber(value.companyId)

  if (!companyId) {
    return null
  }

  return {
    companyId,
    externalCode: toOptionalString(value.externalCode),
    lastImportId: toOptionalNumber(value.lastImportId),
    lastViewedAt: toOptionalString(value.lastViewedAt) ?? new Date().toISOString(),
    latestPeriodId: toOptionalNumber(value.latestPeriodId),
    name: toOptionalString(value.name),
    periodCount: toOptionalNumber(value.periodCount),
  }
}

function readHistoryPayload(): { payload: RecentHistoryPayload; storageAvailable: boolean } {
  if (!canUseStorage()) {
    return {
      payload: EMPTY_HISTORY_PAYLOAD,
      storageAvailable: false,
    }
  }

  try {
    const raw = window.localStorage.getItem(RECENT_HISTORY_STORAGE_KEY)

    if (!raw) {
      return {
        payload: EMPTY_HISTORY_PAYLOAD,
        storageAvailable: true,
      }
    }

    const parsed = JSON.parse(raw) as Partial<RecentHistoryPayload>
    const imports = Array.isArray(parsed.imports)
      ? parsed.imports
          .map((item) => sanitizeRecentImportRecord(item))
          .filter((item): item is RecentImportRecord => item !== null)
      : []
    const companies = Array.isArray(parsed.companies)
      ? parsed.companies
          .map((item) => sanitizeRecentCompanyRecord(item))
          .filter((item): item is RecentCompanyRecord => item !== null)
      : []

    return {
      payload: {
        companies,
        imports,
      },
      storageAvailable: true,
    }
  } catch {
    return {
      payload: EMPTY_HISTORY_PAYLOAD,
      storageAvailable: false,
    }
  }
}

function writeHistoryPayload(payload: RecentHistoryPayload) {
  if (!canUseStorage()) {
    return false
  }

  try {
    window.localStorage.setItem(RECENT_HISTORY_STORAGE_KEY, JSON.stringify(payload))
    return true
  } catch {
    return false
  }
}

function sortByRecent<T extends { lastViewedAt: string }>(records: T[]) {
  return [...records].sort((left, right) => right.lastViewedAt.localeCompare(left.lastViewedAt))
}

function capRecentItems<T>(records: T[]) {
  return records.slice(0, MAX_RECENT_ITEMS)
}

function mergeRecentImportRecord(current: RecentImportRecord, next: RecentImportRecord): RecentImportRecord {
  return {
    companyId: next.companyId ?? current.companyId,
    companyName: next.companyName ?? current.companyName,
    importId: next.importId,
    lastViewedAt: next.lastViewedAt,
    periodId: next.periodId ?? current.periodId,
    sourceReference: next.sourceReference ?? current.sourceReference,
    status: next.status ?? current.status,
  }
}

function mergeRecentCompanyRecord(current: RecentCompanyRecord, next: RecentCompanyRecord): RecentCompanyRecord {
  return {
    companyId: next.companyId,
    externalCode: next.externalCode ?? current.externalCode,
    lastImportId: next.lastImportId ?? current.lastImportId,
    lastViewedAt: next.lastViewedAt,
    latestPeriodId: next.latestPeriodId ?? current.latestPeriodId,
    name: next.name ?? current.name,
    periodCount: next.periodCount ?? current.periodCount,
  }
}

function commitPayload(payload: RecentHistoryPayload, storageAvailable: boolean) {
  if (!storageAvailable) {
    return {
      ...EMPTY_HISTORY_PAYLOAD,
      storageAvailable: false,
    }
  }

  const didWrite = writeHistoryPayload(payload)

  if (!didWrite) {
    return {
      ...EMPTY_HISTORY_PAYLOAD,
      storageAvailable: false,
    }
  }

  return {
    ...payload,
    storageAvailable: true,
  }
}

export function readRecentHistory(): RecentHistoryState {
  const { payload, storageAvailable } = readHistoryPayload()

  return {
    ...payload,
    storageAvailable,
  }
}

export function saveRecentImport(record: RecentImportRecord): RecentHistoryState {
  const { payload, storageAvailable } = readHistoryPayload()

  if (!storageAvailable) {
    return {
      ...payload,
      storageAvailable: false,
    }
  }

  const existingRecord = payload.imports.find((item) => item.importId === record.importId)
  const nextImports = capRecentItems(
    sortByRecent([
      existingRecord ? mergeRecentImportRecord(existingRecord, record) : record,
      ...payload.imports.filter((item) => item.importId !== record.importId),
    ]),
  )

  return commitPayload(
    {
      ...payload,
      imports: nextImports,
    },
    storageAvailable,
  )
}

export function saveRecentCompany(record: RecentCompanyRecord): RecentHistoryState {
  const { payload, storageAvailable } = readHistoryPayload()

  if (!storageAvailable) {
    return {
      ...payload,
      storageAvailable: false,
    }
  }

  const existingRecord = payload.companies.find((item) => item.companyId === record.companyId)
  const nextCompanies = capRecentItems(
    sortByRecent([
      existingRecord ? mergeRecentCompanyRecord(existingRecord, record) : record,
      ...payload.companies.filter((item) => item.companyId !== record.companyId),
    ]),
  )

  return commitPayload(
    {
      ...payload,
      companies: nextCompanies,
    },
    storageAvailable,
  )
}

export function clearRecentImports(): RecentHistoryState {
  const { payload, storageAvailable } = readHistoryPayload()

  return commitPayload(
    {
      ...payload,
      imports: [],
    },
    storageAvailable,
  )
}

export function clearRecentCompanies(): RecentHistoryState {
  const { payload, storageAvailable } = readHistoryPayload()

  return commitPayload(
    {
      ...payload,
      companies: [],
    },
    storageAvailable,
  )
}
