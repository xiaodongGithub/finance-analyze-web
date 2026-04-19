const ANALYSIS_CONTEXT_STORAGE_KEY = 'finance-analyze-web.analysis-context.v1'

export type AnalysisContextView = 'workspace' | 'analysis' | 'comparison'

export interface AnalysisContextRecord {
  analysisPeriodId?: number
  analysisPeriodLabel?: string
  companyId: number
  companyName?: string
  externalCode?: string
  lastViewedAt: string
  lastView: AnalysisContextView
  workspacePeriodId?: number
  workspacePeriodLabel?: string
}

export interface AnalysisContextState {
  current: AnalysisContextRecord | null
  storageAvailable: boolean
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

function toAnalysisContextView(value: unknown): AnalysisContextView {
  return value === 'analysis' || value === 'comparison' ? value : 'workspace'
}

function sanitizeAnalysisContextRecord(value: unknown): AnalysisContextRecord | null {
  if (!isRecord(value)) {
    return null
  }

  const companyId = toOptionalNumber(value.companyId)

  if (!companyId) {
    return null
  }

  return {
    analysisPeriodId: toOptionalNumber(value.analysisPeriodId),
    analysisPeriodLabel: toOptionalString(value.analysisPeriodLabel),
    companyId,
    companyName: toOptionalString(value.companyName),
    externalCode: toOptionalString(value.externalCode),
    lastViewedAt: toOptionalString(value.lastViewedAt) ?? new Date().toISOString(),
    lastView: toAnalysisContextView(value.lastView),
    workspacePeriodId: toOptionalNumber(value.workspacePeriodId),
    workspacePeriodLabel: toOptionalString(value.workspacePeriodLabel),
  }
}

function readStoredContext(): AnalysisContextState {
  if (!canUseStorage()) {
    return {
      current: null,
      storageAvailable: false,
    }
  }

  try {
    const raw = window.localStorage.getItem(ANALYSIS_CONTEXT_STORAGE_KEY)

    if (!raw) {
      return {
        current: null,
        storageAvailable: true,
      }
    }

    return {
      current: sanitizeAnalysisContextRecord(JSON.parse(raw)),
      storageAvailable: true,
    }
  } catch {
    return {
      current: null,
      storageAvailable: false,
    }
  }
}

function writeStoredContext(record: AnalysisContextRecord | null) {
  if (!canUseStorage()) {
    return false
  }

  try {
    if (record) {
      window.localStorage.setItem(ANALYSIS_CONTEXT_STORAGE_KEY, JSON.stringify(record))
    } else {
      window.localStorage.removeItem(ANALYSIS_CONTEXT_STORAGE_KEY)
    }

    return true
  } catch {
    return false
  }
}

function mergeAnalysisContext(
  current: AnalysisContextRecord | null,
  next: AnalysisContextRecord,
): AnalysisContextRecord {
  if (!current || current.companyId !== next.companyId) {
    return next
  }

  return {
    analysisPeriodId: next.analysisPeriodId ?? current.analysisPeriodId,
    analysisPeriodLabel: next.analysisPeriodLabel ?? current.analysisPeriodLabel,
    companyId: next.companyId,
    companyName: next.companyName ?? current.companyName,
    externalCode: next.externalCode ?? current.externalCode,
    lastViewedAt: next.lastViewedAt,
    lastView: next.lastView,
    workspacePeriodId: next.workspacePeriodId ?? current.workspacePeriodId,
    workspacePeriodLabel: next.workspacePeriodLabel ?? current.workspacePeriodLabel,
  }
}

export function readAnalysisContext(): AnalysisContextState {
  return readStoredContext()
}

export function saveAnalysisContext(record: AnalysisContextRecord): AnalysisContextState {
  const currentState = readStoredContext()

  if (!currentState.storageAvailable) {
    return currentState
  }

  const nextRecord = mergeAnalysisContext(currentState.current, record)
  const didWrite = writeStoredContext(nextRecord)

  if (!didWrite) {
    return {
      current: null,
      storageAvailable: false,
    }
  }

  return {
    current: nextRecord,
    storageAvailable: true,
  }
}

export function getAnalysisContextFocusPeriodId(record: AnalysisContextRecord | null | undefined) {
  return record?.analysisPeriodId ?? record?.workspacePeriodId
}

export function getAnalysisContextFocusPeriodLabel(record: AnalysisContextRecord | null | undefined) {
  return record?.analysisPeriodLabel ?? record?.workspacePeriodLabel
}

export function getAnalysisContextAnalysisPath(record: AnalysisContextRecord | null | undefined) {
  const focusPeriodId = getAnalysisContextFocusPeriodId(record)

  if (!record || !focusPeriodId) {
    return null
  }

  return `/companies/${record.companyId}/analysis/${focusPeriodId}`
}

export function getAnalysisContextComparisonPath(record: AnalysisContextRecord | null | undefined) {
  if (!record) {
    return null
  }

  const focusPeriodId = getAnalysisContextFocusPeriodId(record)

  return focusPeriodId
    ? `/companies/${record.companyId}/analysis/compare?fromPeriodId=${focusPeriodId}`
    : `/companies/${record.companyId}/analysis/compare`
}
