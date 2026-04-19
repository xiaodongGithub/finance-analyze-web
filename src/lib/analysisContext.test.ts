import { describe, expect, it } from 'vitest'
import {
  getAnalysisContextAnalysisPath,
  getAnalysisContextComparisonPath,
  readAnalysisContext,
  saveAnalysisContext,
} from './analysisContext'

describe('analysisContext', () => {
  it('在同一公司内更新工作台上下文时，会保留最近单期分析期间', () => {
    saveAnalysisContext({
      analysisPeriodId: 20231231,
      analysisPeriodLabel: '2023 年年度',
      companyId: 1,
      companyName: '示例企业',
      lastViewedAt: '2026-04-18T19:00:00.000Z',
      lastView: 'analysis',
    })

    const state = saveAnalysisContext({
      companyId: 1,
      companyName: '示例企业',
      lastViewedAt: '2026-04-18T19:05:00.000Z',
      lastView: 'workspace',
      workspacePeriodId: 20241231,
      workspacePeriodLabel: '2024 年年度',
    })

    expect(state.storageAvailable).toBe(true)
    expect(state.current).toMatchObject({
      analysisPeriodId: 20231231,
      companyId: 1,
      workspacePeriodId: 20241231,
    })
    expect(getAnalysisContextAnalysisPath(state.current)).toBe('/companies/1/analysis/20231231')
    expect(getAnalysisContextComparisonPath(state.current)).toBe('/companies/1/analysis/compare?fromPeriodId=20231231')
  })

  it('切换到其他公司时会替换旧上下文，避免残留错误公司信息', () => {
    saveAnalysisContext({
      analysisPeriodId: 20231231,
      analysisPeriodLabel: '2023 年年度',
      companyId: 1,
      companyName: '示例企业 A',
      lastViewedAt: '2026-04-18T19:00:00.000Z',
      lastView: 'analysis',
    })

    const state = saveAnalysisContext({
      companyId: 2,
      companyName: '示例企业 B',
      lastViewedAt: '2026-04-18T19:10:00.000Z',
      lastView: 'workspace',
      workspacePeriodId: 20241231,
      workspacePeriodLabel: '2024 年年度',
    })

    expect(state.current).toMatchObject({
      companyId: 2,
      companyName: '示例企业 B',
      workspacePeriodId: 20241231,
    })
    expect(state.current?.analysisPeriodId).toBeUndefined()
    expect(readAnalysisContext().current?.companyId).toBe(2)
  })
})
