import { describe, expect, it, vi } from 'vitest'
import {
  clearRecentCompanies,
  readRecentHistory,
  saveRecentCompany,
  saveRecentImport,
} from './recentHistory'

describe('recentHistory', () => {
  it('保存最近导入时会按最近访问时间去重并保留最新内容', () => {
    saveRecentImport({
      companyId: 1,
      importId: 101,
      lastViewedAt: '2026-04-18T09:00:00.000Z',
      periodId: 20231231,
      status: 'PROCESSING',
    })
    saveRecentImport({
      companyId: 2,
      importId: 202,
      lastViewedAt: '2026-04-18T09:05:00.000Z',
      periodId: 20241231,
      status: 'SUCCEEDED',
    })

    const state = saveRecentImport({
      companyId: 1,
      companyName: '示例企业',
      importId: 101,
      lastViewedAt: '2026-04-18T09:10:00.000Z',
      periodId: 20231231,
      sourceReference: 'manual://demo',
      status: 'SUCCEEDED',
    })

    expect(state.storageAvailable).toBe(true)
    expect(state.imports.map((item) => item.importId)).toEqual([101, 202])
    expect(state.imports[0]).toMatchObject({
      companyId: 1,
      companyName: '示例企业',
      sourceReference: 'manual://demo',
      status: 'SUCCEEDED',
    })
  })

  it('支持清空最近公司，并在 localStorage 不可用时安全降级', () => {
    saveRecentCompany({
      companyId: 1,
      lastImportId: 101,
      lastViewedAt: '2026-04-18T10:00:00.000Z',
      latestPeriodId: 20231231,
      name: '示例企业',
      periodCount: 1,
    })

    const clearedState = clearRecentCompanies()
    expect(clearedState.storageAvailable).toBe(true)
    expect(clearedState.companies).toEqual([])

    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    expect(
      saveRecentImport({
        importId: 303,
        lastViewedAt: '2026-04-18T11:00:00.000Z',
      }).storageAvailable,
    ).toBe(false)
    expect(readRecentHistory()).toEqual({
      companies: [],
      imports: [],
      storageAvailable: false,
    })

    getItemSpy.mockRestore()
    setItemSpy.mockRestore()
  })
})
