import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiClientError } from '../lib/api'
import { DEFAULT_IMPORT_REQUEST, IMPORT_TEMPLATES } from '../lib/samplePayload'
import { apiValidationErrorFixture, importAcceptedResponseFixture } from '../test/fixtures/api'

const { submitFinancialStatementImportMock } = vi.hoisted(() => ({
  submitFinancialStatementImportMock: vi.fn(),
}))

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof import('../lib/api')>('../lib/api')

  return {
    ...actual,
    submitFinancialStatementImport: submitFinancialStatementImportMock,
  }
})

import { ImportPage } from './ImportPage'

function renderImportPage() {
  render(
    <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
      <ImportPage />
    </MemoryRouter>,
  )
}

function getModeSwitch() {
  return within(screen.getByRole('tablist', { name: '导入编辑模式' }))
}

describe('ImportPage', () => {
  beforeEach(() => {
    submitFinancialStatementImportMock.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('在表单模式下可以直接生成请求并提交成功', async () => {
    submitFinancialStatementImportMock.mockResolvedValue(importAcceptedResponseFixture)

    renderImportPage()

    expect(getModeSwitch().getByRole('tab', { name: '表单模式' })).toHaveAttribute('aria-selected', 'true')

    await userEvent.click(screen.getByRole('button', { name: '提交导入' }))

    expect(submitFinancialStatementImportMock).toHaveBeenCalledTimes(1)
    expect(submitFinancialStatementImportMock).toHaveBeenCalledWith(DEFAULT_IMPORT_REQUEST)
    expect(await screen.findByText('导入请求已受理')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '查看导入状态' })).toHaveAttribute(
      'href',
      `/imports/${importAcceptedResponseFixture.importId}`,
    )
    expect(screen.getByRole('heading', { name: '最近访问' })).toBeInTheDocument()
    expect(screen.getByText(`导入 #${importAcceptedResponseFixture.importId}`)).toBeInTheDocument()
  })

  it('合法 JSON 可以切回表单模式并还原字段内容', async () => {
    renderImportPage()

    await userEvent.click(getModeSwitch().getByRole('tab', { name: 'JSON 模式' }))
    expect(getModeSwitch().getByRole('tab', { name: 'JSON 模式' })).toHaveAttribute('aria-selected', 'true')

    await userEvent.click(getModeSwitch().getByRole('tab', { name: '表单模式' }))

    expect(screen.getByLabelText('公司名称')).toHaveValue(DEFAULT_IMPORT_REQUEST.company.name)
    expect(screen.getByLabelText('财年')).toHaveValue(String(DEFAULT_IMPORT_REQUEST.period.fiscalYear))
    expect(screen.getByLabelText('来源引用')).toHaveValue(DEFAULT_IMPORT_REQUEST.source.sourceReference)
  })

  it('非法 JSON 会阻止切回表单模式', async () => {
    renderImportPage()

    await userEvent.click(getModeSwitch().getByRole('tab', { name: 'JSON 模式' }))

    fireEvent.change(screen.getByLabelText('导入载荷 JSON'), {
      target: { value: '{' },
    })

    await userEvent.click(getModeSwitch().getByRole('tab', { name: '表单模式' }))

    expect(screen.getByText('JSON 语法错误')).toBeInTheDocument()
    expect(screen.getByText('请先修复 JSON 语法错误，再切回表单模式或重新提交。')).toBeInTheDocument()
    expect(getModeSwitch().getByRole('tab', { name: 'JSON 模式' })).toHaveAttribute('aria-selected', 'true')
  })

  it('结构超出支持范围的 JSON 会阻止切回表单模式', async () => {
    renderImportPage()

    await userEvent.click(getModeSwitch().getByRole('tab', { name: 'JSON 模式' }))

    fireEvent.change(screen.getByLabelText('导入载荷 JSON'), {
      target: {
        value: JSON.stringify({
          ...DEFAULT_IMPORT_REQUEST,
          period: {
            ...DEFAULT_IMPORT_REQUEST.period,
            periodType: 'QUARTERLY',
          },
        }),
      },
    })

    await userEvent.click(getModeSwitch().getByRole('tab', { name: '表单模式' }))

    expect(screen.getByText('JSON 结构超出表单范围')).toBeInTheDocument()
    expect(screen.getByText('表单编辑器当前仅支持 period.periodType = ANNUAL。')).toBeInTheDocument()
    expect(getModeSwitch().getByRole('tab', { name: 'JSON 模式' })).toHaveAttribute('aria-selected', 'true')
  })

  it('可以通过键盘方向键切换编辑模式标签', async () => {
    renderImportPage()

    const formTab = getModeSwitch().getByRole('tab', { name: '表单模式' })
    formTab.focus()

    fireEvent.keyDown(formTab, { key: 'ArrowRight' })

    expect(getModeSwitch().getByRole('tab', { name: 'JSON 模式' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel', { name: 'JSON 模式' })).toBeInTheDocument()
  })

  it('可以应用最小指标模板并更新表单内容', async () => {
    const minimalTemplate = IMPORT_TEMPLATES.find((template) => template.id === 'minimal-v1')
    expect(minimalTemplate).toBeDefined()

    renderImportPage()

    await userEvent.selectOptions(screen.getByLabelText('导入模板'), 'minimal-v1')
    await userEvent.click(screen.getByRole('button', { name: '应用模板' }))

    expect(screen.getByLabelText('公司名称')).toHaveValue(minimalTemplate?.request.company.name)
    expect(screen.getByLabelText('来源引用')).toHaveValue(minimalTemplate?.request.source.sourceReference)
    expect(screen.getByText('最小指标模板')).toBeInTheDocument()
  })

  it('缺少 v1 必需科目时会在前端阻止提交', async () => {
    renderImportPage()

    const cashFlowSection = screen.getByRole('heading', { name: '现金流量表' }).closest('section')
    expect(cashFlowSection).not.toBeNull()

    await userEvent.click(within(cashFlowSection as HTMLElement).getByRole('button', { name: '删除' }))

    expect(screen.getByRole('button', { name: '提交导入' })).toBeDisabled()
    expect(screen.getByText('现金流量表：缺少 v1 必需科目 OPERATING_CASH_FLOW。')).toBeInTheDocument()
  })

  it('后端业务校验错误会与前端 JSON 语法错误区分展示', async () => {
    submitFinancialStatementImportMock.mockRejectedValue(new ApiClientError(apiValidationErrorFixture))

    renderImportPage()

    await userEvent.click(screen.getByRole('button', { name: '提交导入' }))

    expect(await screen.findByText('后端校验未通过')).toBeInTheDocument()
    expect(screen.getByText('period.fiscalYear: 不能为空。')).toBeInTheDocument()
  })
})
