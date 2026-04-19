import type {
  ApiErrorResponse,
  CompanyAnalysisComparisonView,
  CompanyPeriodAnalysisView,
  CompanyPeriodListView,
  FinancialStatementImportAcceptedResponse,
  FinancialStatementImportRequest,
  FinancialStatementImportStatusResponse,
} from '../types/api'

export type RequestErrorKind = 'validation' | 'network' | 'http' | 'unknown'

export interface RequestErrorInfo {
  code?: string
  details: string[]
  kind: RequestErrorKind
  message: string
  status?: number
  title: string
}

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (!value || typeof value !== 'object') {
    return false
  }

  return 'code' in value && 'message' in value && 'status' in value
}

function extractLooseMessage(payload: unknown) {
  if (typeof payload === 'string' && payload.trim()) {
    return payload.trim()
  }

  if (!payload || typeof payload !== 'object') {
    return null
  }

  if ('message' in payload && typeof payload.message === 'string' && payload.message.trim()) {
    return payload.message.trim()
  }

  return null
}

function resolveHttpErrorMessage(status: number, payload: unknown) {
  const payloadMessage = extractLooseMessage(payload)

  if (payloadMessage) {
    return payloadMessage
  }

  if (status === 404) {
    return '未找到对应资源，请检查输入的 ID 是否正确。'
  }

  if (status === 401 || status === 403) {
    return '当前请求没有访问权限，请确认后端服务配置。'
  }

  if (status >= 500) {
    return '后端服务暂时不可用，请稍后重试。'
  }

  if (status >= 400) {
    return '请求未成功，请检查输入内容后重试。'
  }

  return '请求失败，请稍后重试。'
}

function resolveHttpErrorTitle(status: number) {
  if (status === 404) {
    return '未找到对应资源'
  }

  if (status === 401 || status === 403) {
    return '接口访问受限'
  }

  if (status >= 500) {
    return '后端服务异常'
  }

  return `接口请求失败 (${status})`
}

function formatApiErrorDetail(detail: ApiErrorResponse['details'][number]) {
  return detail.field ? `${detail.field}: ${detail.message}` : detail.message
}

function buildCodeDetails(code?: string, details: string[] = []) {
  if (!code || details.length > 0) {
    return details
  }

  return [`错误代码：${code}`]
}

export class ApiClientError extends Error {
  readonly status: number
  readonly code: string
  readonly path: string
  readonly details: ApiErrorResponse['details']

  constructor(error: ApiErrorResponse) {
    super(error.message)
    this.name = 'ApiClientError'
    this.status = error.status
    this.code = error.code
    this.path = error.path
    this.details = error.details
  }
}

export class ApiHttpError extends Error {
  readonly payload: unknown
  readonly status: number

  constructor(status: number, message: string, payload: unknown) {
    super(message)
    this.name = 'ApiHttpError'
    this.status = status
    this.payload = payload
  }
}

export class ApiNetworkError extends Error {
  readonly reason?: string

  constructor(
    message = '无法连接到后端服务，请确认本地服务已启动，并检查开发代理或网络配置。',
    reason?: string,
  ) {
    super(message)
    this.name = 'ApiNetworkError'
    this.reason = reason
  }
}

export function createRequestError({
  code,
  details = [],
  kind = 'unknown',
  message,
  status,
  title,
}: {
  code?: string
  details?: string[]
  kind?: RequestErrorKind
  message: string
  status?: number
  title: string
}): RequestErrorInfo {
  return {
    code,
    details,
    kind,
    message,
    status,
    title,
  }
}

export function normalizeRequestError(error: unknown, fallbackMessage: string): RequestErrorInfo {
  if (error instanceof ApiClientError) {
    const details = error.details.map(formatApiErrorDetail)
    const isValidationError = error.status === 400 || error.status === 422 || details.length > 0

    return createRequestError({
      code: error.code,
      details: buildCodeDetails(error.code, details),
      kind: isValidationError ? 'validation' : 'http',
      message: error.message || fallbackMessage,
      status: error.status,
      title: isValidationError ? '后端校验未通过' : resolveHttpErrorTitle(error.status),
    })
  }

  if (error instanceof ApiHttpError) {
    const payloadMessage = extractLooseMessage(error.payload)
    const details =
      payloadMessage && payloadMessage !== error.message ? [payloadMessage] : []

    return createRequestError({
      details,
      kind: 'http',
      message: error.message || fallbackMessage,
      status: error.status,
      title: resolveHttpErrorTitle(error.status),
    })
  }

  if (error instanceof ApiNetworkError) {
    return createRequestError({
      details: error.reason ? [`底层错误：${error.reason}`] : [],
      kind: 'network',
      message: error.message || fallbackMessage,
      title: '网络连接失败',
    })
  }

  if (error instanceof Error) {
    return createRequestError({
      kind: 'unknown',
      message: error.message || fallbackMessage,
      title: '发生未预期错误',
    })
  }

  return createRequestError({
    kind: 'unknown',
    message: fallbackMessage,
    title: '发生未预期错误',
  })
}

async function parseJson(response: Response) {
  const text = await response.text()

  if (!text) {
    return null
  }

  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response

  try {
    response = await fetch(path, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    })
  } catch (caughtError) {
    throw new ApiNetworkError(
      undefined,
      caughtError instanceof Error ? caughtError.message : undefined,
    )
  }

  const payload = await parseJson(response)

  if (!response.ok) {
    if (isApiErrorResponse(payload)) {
      throw new ApiClientError(payload)
    }

    throw new ApiHttpError(response.status, resolveHttpErrorMessage(response.status, payload), payload)
  }

  return payload as T
}

export function getImportStatus(importId: string | number) {
  return requestJson<FinancialStatementImportStatusResponse>(`/api/v1/imports/${importId}`)
}

export function submitFinancialStatementImport(request: FinancialStatementImportRequest) {
  return requestJson<FinancialStatementImportAcceptedResponse>('/api/v1/imports/financial-statements', {
    method: 'POST',
    body: JSON.stringify(request),
  })
}

export function getCompanyPeriods(companyId: string | number) {
  return requestJson<CompanyPeriodListView>(`/api/v1/companies/${companyId}/periods`)
}

export function getCompanyPeriodAnalysis(companyId: string | number, periodId: string | number) {
  return requestJson<CompanyPeriodAnalysisView>(
    `/api/v1/companies/${companyId}/analysis/${periodId}`,
  )
}

export function getCompanyComparison(companyId: string | number) {
  return requestJson<CompanyAnalysisComparisonView>(`/api/v1/companies/${companyId}/analysis/compare`)
}
