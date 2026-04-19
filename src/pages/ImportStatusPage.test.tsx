import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_IMPORT_REQUEST } from '../lib/samplePayload'
import { importStatusResponseFixture } from '../test/fixtures/api'

const { getImportStatusMock } = vi.hoisted(() => ({
  getImportStatusMock: vi.fn(),
}))

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof import('../lib/api')>('../lib/api')

  return {
    ...actual,
    getImportStatus: getImportStatusMock,
  }
})

import { ImportStatusPage } from './ImportStatusPage'

function renderImportStatusPage(initialEntry = '/imports/101') {
  render(
    <MemoryRouter
      future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      initialEntries={[initialEntry]}
    >
      <Routes>
        <Route path="/imports/status" element={<ImportStatusPage />} />
        <Route path="/imports/:importId" element={<ImportStatusPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ImportStatusPage', () => {
  beforeEach(() => {
    getImportStatusMock.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('在导入成功时展示中文状态、摘要卡片和后续导航', async () => {
    getImportStatusMock.mockResolvedValue({
      ...importStatusResponseFixture,
      status: 'ANALYSIS_COMPLETED',
      rawPayload: DEFAULT_IMPORT_REQUEST,
    })

    renderImportStatusPage()

    expect(await screen.findByText('导入处理完成')).toBeInTheDocument()
    expect(getImportStatusMock).toHaveBeenCalledWith('101')

    const overviewCard = screen.getByRole('heading', { name: '导入 #101' }).closest('article')
    expect(overviewCard).not.toBeNull()
    expect(within(overviewCard as HTMLElement).getByText('已完成')).toBeInTheDocument()

    const resultSummaryCard = screen.getByRole('heading', { name: '处理结果概览' }).closest('article')
    expect(resultSummaryCard).not.toBeNull()
    expect(within(resultSummaryCard as HTMLElement).getByText('生成指标')).toBeInTheDocument()
    expect(within(resultSummaryCard as HTMLElement).getByText('生成观察项')).toBeInTheDocument()

    const payloadSummaryCard = screen.getByRole('heading', { name: '原始请求关键信息' }).closest('article')
    expect(payloadSummaryCard).not.toBeNull()
    expect(within(payloadSummaryCard as HTMLElement).getByText('公司名称')).toBeInTheDocument()
    expect(within(payloadSummaryCard as HTMLElement).getByText(DEFAULT_IMPORT_REQUEST.company.name)).toBeInTheDocument()

    expect(within(overviewCard as HTMLElement).getByRole('link', { name: '打开公司工作台' })).toHaveAttribute(
      'href',
      '/companies/1',
    )
    expect(within(overviewCard as HTMLElement).getByRole('link', { name: '打开单期分析' })).toHaveAttribute(
      'href',
      '/companies/1/analysis/20231231',
    )
  })

  it('在处理中支持手动刷新并继续展示处理中反馈', async () => {
    getImportStatusMock
      .mockResolvedValueOnce({
        ...importStatusResponseFixture,
        status: 'PROCESSING',
        completedAt: null,
        message: '导入仍在进行中，请稍候。',
        resultDetails: null,
        rawPayload: DEFAULT_IMPORT_REQUEST,
      })
      .mockResolvedValueOnce({
        ...importStatusResponseFixture,
        status: 'PROCESSING',
        completedAt: null,
        message: '导入仍在进行中，请稍候。',
        resultDetails: {
          completedFacts: 3,
        },
        rawPayload: DEFAULT_IMPORT_REQUEST,
      })

    renderImportStatusPage()

    expect(await screen.findByText('导入仍在处理中')).toBeInTheDocument()
    const overviewCard = screen.getByRole('heading', { name: '导入 #101' }).closest('article')
    expect(overviewCard).not.toBeNull()
    expect(within(overviewCard as HTMLElement).getByText('处理中')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '打开单期分析' })).not.toBeInTheDocument()

    await userEvent.click(screen.getAllByRole('button', { name: '立即刷新' })[0])

    await waitFor(() => {
      expect(getImportStatusMock).toHaveBeenCalledTimes(2)
    })

    const resultSummaryCard = screen.getByRole('heading', { name: '处理结果概览' }).closest('article')
    expect(resultSummaryCard).not.toBeNull()
    expect(within(resultSummaryCard as HTMLElement).getByText('已完成事实')).toBeInTheDocument()
    expect(within(resultSummaryCard as HTMLElement).getByText('3')).toBeInTheDocument()
  })

  it('可以通过回车键提交导入状态查询表单', async () => {
    getImportStatusMock.mockResolvedValue({
      ...importStatusResponseFixture,
      rawPayload: DEFAULT_IMPORT_REQUEST,
    })

    renderImportStatusPage('/imports/status')

    await userEvent.type(screen.getByLabelText('导入 ID'), '101{enter}')

    expect(await screen.findByText('导入处理完成')).toBeInTheDocument()
    expect(getImportStatusMock).toHaveBeenCalledWith('101')
  })

  it('在导入失败且缺少 rawPayload 时展示失败反馈与空态说明', async () => {
    getImportStatusMock.mockResolvedValue({
      ...importStatusResponseFixture,
      status: 'FAILED',
      message: '导入失败，存在无法落库的条目。',
      resultDetails: {
        failedItems: 2,
        warnings: 1,
      },
      rawPayload: null,
    })

    renderImportStatusPage()

    expect(await screen.findByText('导入处理失败')).toBeInTheDocument()
    const overviewCard = screen.getByRole('heading', { name: '导入 #101' }).closest('article')
    expect(overviewCard).not.toBeNull()
    expect(within(overviewCard as HTMLElement).getByText('处理失败')).toBeInTheDocument()
    expect(screen.getByText('失败条目')).toBeInTheDocument()
    expect(screen.getByText('原始载荷为空')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '打开单期分析' })).not.toBeInTheDocument()
  })
})
