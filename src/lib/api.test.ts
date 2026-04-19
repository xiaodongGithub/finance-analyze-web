import { describe, expect, it } from 'vitest'
import {
  ApiClientError,
  ApiNetworkError,
  normalizeRequestError,
} from './api'
import { apiValidationErrorFixture } from '../test/fixtures/api'

describe('normalizeRequestError', () => {
  it('能把后端标准校验错误归一化为 validation 类型', () => {
    const result = normalizeRequestError(
      new ApiClientError(apiValidationErrorFixture),
      '请求失败。',
    )

    expect(result).toMatchObject({
      kind: 'validation',
      title: '后端校验未通过',
      message: '导入参数校验失败。',
      code: 'IMPORT_VALIDATION_FAILED',
    })
    expect(result.details).toContain('period.fiscalYear: 不能为空。')
  })

  it('能把网络错误归一化为 network 类型', () => {
    const result = normalizeRequestError(
      new ApiNetworkError(undefined, 'fetch failed'),
      '请求失败。',
    )

    expect(result).toMatchObject({
      kind: 'network',
      title: '网络连接失败',
    })
    expect(result.details).toContain('底层错误：fetch failed')
  })
})
