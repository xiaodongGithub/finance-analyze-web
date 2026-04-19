# Story E2-S1：增加表单化导入编辑器

## Story Header

- Story ID：`E2-S1`
- Epic：`E2 - 导入与状态工作流完善`
- 状态：`已实现待验收`
- 优先级：`高`
- Sprint：`sprint-1`

## 当前 BMad 定位

- 当前项目处于 `sprint-1-in-progress`
- 本轮 Sprint 目标之一，是把导入页从“仅适合开发者使用的 JSON 提交界面”推进到“普通分析用户也能理解和使用”的阶段
- `E1-S1`、`E1-S2`、`E1-S3` 已完成，为本 story 提供了统一状态反馈、错误归一化和自动化测试基础
- `E2-S1` 是 `sprint-status.yaml` 中当前 Sprint 的下一个计划 story，也是 `E2-S2` 的直接前置依赖

## Story 陈述

作为需要导入单公司单年度财务报表的分析用户，
我希望在保留原始 JSON 提交能力的同时，获得一个结构化、可切换的表单化导入编辑器，
从而无需手写整段请求体，也能完成公司、期间、报表和报表条目的录入，并稳定提交到既有导入接口。

## 为什么这个 Story 存在

当前 `ImportPage` 已具备可运行的主路径，但仍明显偏向开发者使用方式：

- 页面只有一个原始 JSON 文本域
- 用户必须自行理解 `FinancialStatementImportRequest` 的嵌套结构
- 表单缺少对公司、期间、报表和条目的显式建模
- JSON 编辑能力虽强，但对普通用户的输入门槛偏高

与此同时，项目当前已经具备推进这个 story 的必要基础：

- `E1-S1` 已统一页面消息样式与中文文案，表单模式可以复用一致的状态反馈
- `E1-S2` 已统一错误归一化与展示，表单与 JSON 模式都可以复用同一套错误出口
- `E1-S3` 已建立测试基线，适合在本 story 中补充双模式切换和提交主路径覆盖

因此，`E2-S1` 的核心不是增加“另一个输入框”，而是为导入页补齐一个面向真实使用者的结构化编辑层，并把它和现有 JSON 模式安全地串起来。

## 来源输入

- `http://localhost:8080/v3/api-docs`
  - 读取时间：`2026-04-18`
- `_bmad-output/planning-artifacts/finance-analyze-web-prd.md`
- `_bmad-output/planning-artifacts/finance-analyze-web-architecture.md`
- `_bmad-output/planning-artifacts/finance-analyze-web-epics-and-stories.md`
- `_bmad-output/planning-artifacts/finance-analyze-web-implementation-readiness.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `_bmad-output/implementation-artifacts/sprint-1-foundation-and-import-hardening.md`
- `_bmad-output/implementation-artifacts/E1-S1-unify-page-state-feedback-and-copy-guidelines.md`
- `_bmad-output/implementation-artifacts/E1-S2-enhance-api-client-and-error-normalization.md`
- `_bmad-output/implementation-artifacts/E1-S3-establish-frontend-test-scaffold-and-fixtures.md`
- `src/pages/ImportPage.tsx`
- `src/lib/api.ts`
- `src/lib/samplePayload.ts`
- `src/types/api.ts`
- `../finance-analyze/src/main/java/cn/xd/financeanalyze/ingestion/controller/FinancialStatementImportController.java`
- `../finance-analyze/src/main/java/cn/xd/financeanalyze/ingestion/dto/*.java`
- `../finance-analyze/src/main/java/cn/xd/financeanalyze/ingestion/service/ImportValidationService.java`
- `../finance-analyze/src/main/java/cn/xd/financeanalyze/statement/service/LineItemDictionaryService.java`
- `../finance-analyze/src/main/java/cn/xd/financeanalyze/metric/service/MetricDefinitionDictionaryService.java`

## 依赖

- 必需依赖：
  - `E1-S2`
- 强支撑依赖：
  - `E1-S1`
  - `E1-S3`

## 范围

### In Scope

- 在导入页中增加“表单模式 / JSON 模式”的双模式编辑入口
- 定义并实现表单模式下的字段分组、字段约束和最小结构范围
- 为公司、期间、报表和报表条目建立明确的前端编辑模型
- 定义表单模式与 JSON 模式之间的切换规则，避免无提示丢失内容
- 在提交前展示结构化的准备状态或阻塞原因
- 明确表单编辑结果如何映射到 `POST /api/v1/imports/financial-statements` 的请求体
- 为双模式切换、成功提交和阻塞场景补最小自动化测试

### Out Of Scope

- 新增后端接口、后端枚举或后端校验规则
- 引入季度导入能力
- 引入本地历史记录、最近导入记录或模式偏好持久化
- 引入完整的样例模板库或复杂模板管理
- 前端完整复刻后端全部业务校验
- 重构整个导入页为复杂的多步向导
- 解决 JavaScript `number` 与后端 `DECIMAL(19,4)` 之间的精度建模问题

## 本 Story 锁定的决策

- 表单模式与 JSON 模式必须同时存在，不能以表单模式替换原始 JSON 模式。
- 导入页默认进入表单模式，但必须提供显式切换入口进入 JSON 模式。
- 表单模式仅覆盖后端 `v1` 当前真实支持的结构：
  - `period.periodType` 固定为 `ANNUAL`
  - `period.fiscalQuarter` 不在表单中暴露
  - `source.sourceType` 固定为 `MANUAL_JSON`
- 表单模式只支持当前后端字典已知的 canonical line-item code，不提供自由文本 code 输入。
- 报表结构固定为三类年度财务报表：
  - `INCOME_STATEMENT`
  - `BALANCE_SHEET`
  - `CASH_FLOW_STATEMENT`
- 表单模式按报表类型分组展示条目，单个报表类型在表单中只出现一次，不允许重复创建同类报表分组。
- JSON 模式仍保留“开发者直编请求体”的能力，但当 JSON 结构无法被表单完整表达时，不允许静默切回表单模式。
- 提交前只做结构层、本地格式层与模式切换层检查。
  更深的 canonical code 缺失、报表兼容性和 required metrics 相关问题继续由后端兜底，`E2-S2` 再补强前端前置校验。
- 当前页仍沿用现有 `DEFAULT_IMPORT_PAYLOAD` 作为默认草稿来源，不在本 story 单独发明新的模板体系。

## 表单模式字段范围

### 1. 公司信息 `company`

| 表单字段 | 请求路径 | 必填 | 规则 | UI 建议 |
| --- | --- | --- | --- | --- |
| 公司外部代码 | `company.externalCode` | 否 | 最长 `64` 字符；空值时不写入请求 | 单行文本输入 |
| 公司名称 | `company.name` | 是 | 去首尾空白后不能为空；最长 `255` 字符 | 单行文本输入 |

### 2. 期间信息 `period`

| 表单字段 | 请求路径 | 必填 | 规则 | UI 建议 |
| --- | --- | --- | --- | --- |
| 期间类型 | `period.periodType` | 是 | 固定为 `ANNUAL` | 只读字段或禁用选择器 |
| 财年 | `period.fiscalYear` | 是 | 整数，范围 `1900-9999` | 数字输入 |
| 期末日期 | `period.periodEndDate` | 是 | `YYYY-MM-DD`；提交时使用 ISO 日期字符串 | 日期输入 |
| 财季 | `period.fiscalQuarter` | 否 | `ANNUAL` 导入必须省略 | 不展示 |

### 3. 报表信息 `statements`

表单模式固定呈现三张报表分组，每组分别映射一个 `statementType`：

| 表单分组 | 请求值 | 组内规则 |
| --- | --- | --- |
| 利润表 | `INCOME_STATEMENT` | 条目来自利润表 canonical code 范围 |
| 资产负债表 | `BALANCE_SHEET` | 条目来自资产负债表 canonical code 范围 |
| 现金流量表 | `CASH_FLOW_STATEMENT` | 条目来自现金流量表 canonical code 范围 |

每个报表分组中的条目字段定义如下：

| 表单字段 | 请求路径 | 必填 | 规则 | UI 建议 |
| --- | --- | --- | --- | --- |
| 科目编码 | `statements[i].items[j].code` | 是 | 必须是当前字典支持的 uppercase canonical code；按报表类型过滤选项 | 下拉选择 |
| 数值 | `statements[i].items[j].value` | 是 | 数字；提交时映射为 JSON number | 数字输入 |
| 币种 | `statements[i].items[j].currency` | 是 | 三位大写 ISO 货币代码，如 `CNY` / `USD` | 文本输入或下拉选择 |
| 单位倍率 | `statements[i].items[j].unitScale` | 是 | 正整数，例如 `1`、`1000`、`10000`、`1000000` | 预设下拉 + 可编辑输入 |

### 4. 来源信息 `source`

| 表单字段 | 请求路径 | 必填 | 规则 | UI 建议 |
| --- | --- | --- | --- | --- |
| 来源类型 | `source.sourceType` | 是 | 固定为 `MANUAL_JSON`，因为后端当前只支持该枚举值 | 只读字段 |
| 来源引用 | `source.sourceReference` | 是 | 去首尾空白后不能为空；最长 `255` 字符 | 单行文本输入 |

## 报表条目可选范围

表单模式只暴露当前后端 `LineItemDictionaryService` 已知且可表达的 code 集合。  
按报表类型分组如下：

### 利润表 `INCOME_STATEMENT`

- `REVENUE`
- `COGS`
- `GROSS_PROFIT`
- `OPERATING_INCOME`
- `NET_INCOME`

### 资产负债表 `BALANCE_SHEET`

- `CASH_AND_CASH_EQUIVALENTS`
- `CURRENT_ASSETS`
- `CURRENT_LIABILITIES`
- `TOTAL_ASSETS`
- `TOTAL_LIABILITIES`
- `SHAREHOLDERS_EQUITY`

### 现金流量表 `CASH_FLOW_STATEMENT`

- `OPERATING_CASH_FLOW`

### 当前 v1 指标最小推荐覆盖集

以下 code 当前会被后端用于 `v1` 指标计算与导入校验，建议在表单中以“推荐必填”或“核心指标所需”方式明确提示：

- 利润表：
  - `REVENUE`
  - `GROSS_PROFIT`
  - `OPERATING_INCOME`
  - `NET_INCOME`
- 资产负债表：
  - `CURRENT_ASSETS`
  - `CURRENT_LIABILITIES`
  - `TOTAL_ASSETS`
  - `TOTAL_LIABILITIES`
  - `SHAREHOLDERS_EQUITY`
- 现金流量表：
  - `OPERATING_CASH_FLOW`

## 建议的前端编辑模型

为了兼容“表单允许半成品输入”和“请求体需要结构稳定”这两个目标，建议在页面内部使用独立于 API 类型的表单草稿模型，而不是直接拿 `FinancialStatementImportRequest` 作为表单 state。

建议最小模型如下：

```ts
type ImportFormDraft = {
  company: {
    externalCode: string
    name: string
  }
  period: {
    fiscalYear: string
    periodEndDate: string
  }
  statements: Record<StatementType, StatementSectionDraft>
  source: {
    sourceReference: string
  }
}

type StatementSectionDraft = {
  items: StatementItemDraft[]
}

type StatementItemDraft = {
  id: string
  code: string
  value: string
  currency: string
  unitScale: string
}
```

这样处理的原因：

- 表单输入阶段允许临时空值和半成品，不强迫每次按 API 请求结构落盘
- `value`、`unitScale`、`fiscalYear` 在输入时保留字符串形态，更容易做局部校验与错误提示
- `id` 只服务前端列表渲染，不进入后端请求
- 提交前再把草稿映射为 `FinancialStatementImportRequest`

## 表单模式与 JSON 模式切换规则

### 总体原则

- 模式切换不能静默丢失用户当前编辑结果
- 表单模式与 JSON 模式共享同一个业务语义，但不共享同一种内部编辑形态
- JSON 模式允许用户直接编辑文本；表单模式只处理当前 story 明确支持的结构范围

### 规则 1：首次进入页面

- 默认进入“表单模式”
- 初始草稿来源仍使用现有 `DEFAULT_IMPORT_PAYLOAD`
- 页面同时持有：
  - 表单草稿 `formDraft`
  - JSON 文本 `jsonText`
  - 当前模式 `mode`
  - 切换/校验错误 `modeError`

### 规则 2：从表单模式切到 JSON 模式

- 必须始终允许切换
- 切换时使用当前 `formDraft` 生成 `FinancialStatementImportRequest`
- 生成后的请求体以格式化 JSON 写入 `jsonText`
- 该方向切换不应丢失内容，也不需要额外确认

### 规则 3：在 JSON 模式中编辑

- 用户编辑的始终是原始文本，不应在每次键入时强制覆盖或自动格式化
- 页面应允许 JSON 暂时处于“语法未完成”状态
- 当 JSON 不可解析时：
  - 保持在 JSON 模式
  - 明确提示“当前 JSON 尚不能切回表单模式”
  - 不清空用户输入

### 规则 4：从 JSON 模式切到表单模式

- 必须先完成两步检查：
  - JSON 语法可解析
  - 解析后的对象能被当前表单范围完整表达
- 以下任一情况发生时，必须阻止切换并留在 JSON 模式：
  - JSON 语法错误
  - 缺失顶层必需结构：`company`、`period`、`statements`、`source`
  - `period.periodType !== 'ANNUAL'`
  - `period.fiscalQuarter` 存在且非空
  - `source.sourceType !== 'MANUAL_JSON'`
  - 出现未知 `statementType`
  - 同一 `statementType` 出现多次，表单无法一一映射
  - 条目 `code` 不属于当前表单支持的 canonical code 集合
  - 任意条目落在错误的报表分组中
  - 存在当前表单模型无法表达的额外结构，切回表单会造成信息丢失
- 只有在完整映射成功时，才允许：
  - 更新 `formDraft`
  - 切换到表单模式
  - 清空 `modeError`

### 规则 5：模式切换后的内容保留

- 表单 -> JSON：以表单当前结果为准
- JSON -> 表单：以 JSON 解析成功后的结构为准
- 任一切换失败时，都必须保留用户切换前所在模式中的原始编辑内容

## 提交前状态定义

本 story 需要把“是否可提交”从单一的按钮点击行为，提升为用户可感知的页面状态。

### 状态 1：编辑中-未完成

触发条件：

- 必填字段为空
- 数字字段无法解析
- 货币代码格式不正确
- 某条目存在半成品输入
- JSON 模式下语法错误
- JSON 模式下结构不可映射回表单

页面行为：

- 提交按钮禁用
- 在当前模式内显示阻塞原因
- 表单模式下优先显示分组级和字段级提示
- JSON 模式下优先显示“语法错误 / 结构不兼容”提示

### 状态 2：编辑中-可提交

触发条件：

- 当前模式下的本地结构检查全部通过

页面行为：

- 提交按钮可用
- 在提交按钮附近显示简短的提交前摘要，至少包括：
  - 公司名称
  - 财年与期末日期
  - 已录入报表数
  - 总条目数
  - `sourceReference`

### 状态 3：切换受阻

触发条件：

- 用户尝试从 JSON 模式切回表单，但 JSON 无法完整映射

页面行为：

- 继续停留在 JSON 模式
- 使用统一错误反馈块解释阻塞原因
- 不清空 `jsonText`

### 状态 4：提交中

触发条件：

- 用户点击“提交导入”且本地检查通过

页面行为：

- 复用现有 `PageMessage` 与 `RequestErrorMessage` 模式
- 提交按钮禁用
- 清除旧成功结果与旧错误
- 显示“正在提交导入请求”反馈

## 与 `POST /api/v1/imports/financial-statements` 的请求映射关系

### 顶层映射

| 表单区块 | 请求路径 | 映射规则 |
| --- | --- | --- |
| 公司信息 | `company` | 由公司表单区块整体生成 |
| 期间信息 | `period` | `periodType` 固定写入 `ANNUAL`；`fiscalQuarter` 不写入 |
| 报表信息 | `statements` | 由三类报表分组按固定顺序生成数组 |
| 来源信息 | `source` | `sourceType` 固定写入 `MANUAL_JSON` |

### 字段级映射

| 表单字段 | 请求路径 | 提交前转换 |
| --- | --- | --- |
| 公司外部代码 | `company.externalCode` | `trim()` 后为空则省略 |
| 公司名称 | `company.name` | `trim()` |
| 财年 | `period.fiscalYear` | 从字符串转为整数 |
| 期末日期 | `period.periodEndDate` | 保持 `YYYY-MM-DD` 字符串 |
| 报表类型 | `statements[i].statementType` | 由固定报表分组决定 |
| 科目编码 | `statements[i].items[j].code` | 使用 canonical code 原值 |
| 数值 | `statements[i].items[j].value` | 从字符串转为 number |
| 币种 | `statements[i].items[j].currency` | `trim().toUpperCase()` |
| 单位倍率 | `statements[i].items[j].unitScale` | 从字符串转为正整数 |
| 来源引用 | `source.sourceReference` | `trim()` |

### 数组生成规则

- `statements` 数组顺序固定为：
  - `INCOME_STATEMENT`
  - `BALANCE_SHEET`
  - `CASH_FLOW_STATEMENT`
- 某报表分组若无任何条目，则不写入对应 `statement` 对象
- 单个报表分组内 `items` 的顺序保留用户当前编辑顺序
- 同一报表分组内不允许出现重复的 `code`

### 示例映射

表单模式下，如果用户填写：

- 公司名称：`Example Co`
- 外部代码：`600519`
- 财年：`2025`
- 期末日期：`2025-12-31`
- 利润表中录入 `REVENUE` / `GROSS_PROFIT` / `OPERATING_INCOME` / `NET_INCOME`
- 资产负债表中录入 `CURRENT_ASSETS` / `CURRENT_LIABILITIES` / `TOTAL_ASSETS` / `TOTAL_LIABILITIES` / `SHAREHOLDERS_EQUITY`
- 现金流量表中录入 `OPERATING_CASH_FLOW`
- 来源引用：`sample-2025-risky-case`

则最终提交结构骨架应形如：

```json
{
  "company": {
    "externalCode": "600519",
    "name": "Example Co"
  },
  "period": {
    "periodType": "ANNUAL",
    "fiscalYear": 2025,
    "periodEndDate": "2025-12-31"
  },
  "statements": [
    {
      "statementType": "INCOME_STATEMENT",
      "items": []
    },
    {
      "statementType": "BALANCE_SHEET",
      "items": []
    },
    {
      "statementType": "CASH_FLOW_STATEMENT",
      "items": []
    }
  ],
  "source": {
    "sourceType": "MANUAL_JSON",
    "sourceReference": "sample-2025-risky-case"
  }
}
```

注：

- 示例中的 `items` 在文档中省略具体明细，实际请求必须满足每个已提交报表 `items` 非空
- 前端最终提交的 payload 必须可直接传给现有 `submitFinancialStatementImport(request)`，不新增中间转换接口

## 验收标准

### AC1

- 导入页提供清晰可见的“表单模式 / JSON 模式”切换入口，默认进入表单模式

### AC2

- 表单模式至少覆盖 `company`、`period`、`statements`、`source` 四个顶层区块，并按本 story 定义的字段范围进行录入

### AC3

- 表单中的报表条目按 `statementType` 分组，条目 `code` 只能从当前后端已知 canonical code 范围中选择

### AC4

- 用户可在表单模式与 JSON 模式之间切换，且切换过程不会无提示丢失已编辑内容

### AC5

- 当 JSON 无法解析或无法完整映射为当前表单范围时，页面会阻止切回表单模式并明确说明原因

### AC6

- 表单模式生成的请求体可直接映射为 `FinancialStatementImportRequest`，并成功调用 `POST /api/v1/imports/financial-statements`

### AC7

- 提交前存在明确的“未完成 / 可提交 / 切换受阻 / 提交中”状态反馈，且与 `E1-S1`、`E1-S2` 已建立的反馈模式保持一致

### AC8

- 至少补充以下自动化测试：
  - 表单模式成功生成并提交请求
  - JSON 模式成功切回表单模式
  - 非法 JSON 阻止切回表单模式
  - 结构不兼容 JSON 阻止切回表单模式

## 建议实现方式

### 方案 1：把导入页拆成模式容器 + 两个编辑子块

建议保留 `ImportPage` 作为页面容器，并把编辑区域拆成：

- `ImportEditorModeSwitch`
- `ImportFormEditor`
- `ImportJsonEditor`
- `ImportSubmissionSummary`

这样可以让页面容器继续负责：

- 当前模式
- 提交状态
- API 调用
- 成功 / 失败反馈

而让编辑子块聚焦输入体验与模式内校验。

### 方案 2：把“草稿 <-> 请求体”的映射收敛到共享工具层

建议新增轻量工具函数，例如：

- `createImportFormDraftFromRequest(...)`
- `buildImportRequestFromFormDraft(...)`
- `validateImportFormDraft(...)`
- `tryConvertJsonToFormDraft(...)`

这样可以避免：

- `ImportPage.tsx` 里堆积大量映射逻辑
- 测试只能从页面层间接验证
- 模式切换和提交前检查逻辑纠缠在一起

### 方案 3：延续当前统一反馈模式

本 story 不应再引入另一套错误或提示样式，建议继续复用：

- `PageMessage`
- `RequestErrorMessage`
- `createRequestError(...)`
- `normalizeRequestError(...)`

## 候选修改文件

- `src/pages/ImportPage.tsx`
- `src/lib/samplePayload.ts`
- `src/types/api.ts`
- `src/lib/api.ts`
- `src/pages/ImportPage.test.tsx`

如果需要新增辅助文件，建议优先控制在以下范围：

- `src/components/imports/ImportFormEditor.tsx`
- `src/components/imports/ImportJsonEditor.tsx`
- `src/components/imports/ImportEditorModeSwitch.tsx`
- `src/components/imports/ImportSubmissionSummary.tsx`
- `src/lib/importEditor.ts`

## 任务拆解

### 任务 1：定义并落地表单草稿模型

- 建立适合前端输入过程的 `draft` 结构
- 明确它与 `FinancialStatementImportRequest` 的边界
- 保证字符串输入到最终请求体的转换路径清晰可测

### 任务 2：实现双模式编辑 UI

- 在导入页中增加模式切换入口
- 实现公司、期间、报表和来源四类表单分组
- 保留现有 JSON 文本编辑能力

### 任务 3：实现模式切换与结构映射

- 表单 -> JSON 始终可转
- JSON -> 表单 需要成功解析并完整映射
- 阻止任何会导致静默丢失信息的切换

### 任务 4：补齐提交前状态反馈

- 定义“未完成 / 可提交 / 切换受阻 / 提交中”四类状态
- 在页面中明确展示阻塞原因或提交前摘要

### 任务 5：保证提交流程与现有 API 保持一致

- 仍调用 `submitFinancialStatementImport(request)`
- 不改变受理成功后的结果展示与后续跳转入口
- 不改变当前错误归一化入口

### 任务 6：补测试

- 覆盖至少一个表单成功提交流程
- 覆盖模式切换成功与失败场景
- 避免后续 `E2-S2` 在此基础上修改时引发回归

## 测试说明

本 story 的最低验证应包括：

- `npm run test`
- `npm run build`
- `npm run lint`

并至少覆盖以下手工或自动化场景：

- 默认进入表单模式，且可切换到 JSON 模式
- 表单模式下填写必填信息后可成功提交
- 表单模式生成的 JSON 与当前 API 请求结构一致
- 合法 JSON 可切回表单模式
- 非法 JSON 不可切回表单模式，且不会丢失文本
- 结构超出当前表单范围的 JSON 不可切回表单模式
- 提交失败时仍走统一错误展示

## 本轮实施结果

### 1. 已在导入页落地双模式编辑器

已更新：

- `src/pages/ImportPage.tsx`

当前导入页已经从单一 JSON 文本域升级为：

- 默认进入表单模式
- 支持显式切换到 JSON 模式
- 表单模式覆盖公司、期间、来源和三类报表条目
- JSON 模式保留原始请求体查看与编辑能力

### 2. 已落地表单草稿模型与双向转换工具

已新增：

- `src/lib/importEditor.ts`

该文件已承接：

- 表单草稿结构
- 表单草稿到请求体的构建
- 表单草稿到 JSON 文本的序列化
- JSON 文本到表单草稿的受限转换
- 提交前本地结构校验与摘要生成

### 3. 已把示例请求升级为可复用对象

已更新：

- `src/lib/samplePayload.ts`

当前已同时导出：

- `DEFAULT_IMPORT_REQUEST`
- `DEFAULT_IMPORT_PAYLOAD`

这样页面与测试都能复用同一份基准请求结构，减少重复样例漂移。

### 4. 已补充 E2-S1 关键测试覆盖

已更新：

- `src/pages/ImportPage.test.tsx`

当前已覆盖：

- 表单模式成功生成请求并提交
- 合法 JSON 切回表单模式
- 非法 JSON 阻止切回表单模式
- 结构不兼容 JSON 阻止切回表单模式

## 验证结果

- `npm run test`
- `npm run build`
- `npm run lint`

均已通过。

## 风险与备注

- 后端当前 `sourceType` 只有 `MANUAL_JSON`，因此表单模式虽然不是手写 JSON，本 story 仍必须提交该枚举值，这是后端契约限制，不是前端命名失误。
- 后端当前只支持 `ANNUAL` 导入，因此表单中不要提前暴露季度能力，否则会制造可填但无法提交的假能力。
- 当前前端契约把 `value` 建模为 `number`，而后端数据库约束为 `DECIMAL(19,4)`。本 story 先保持现状，不扩大为“高精度金额编辑器”课题。
- 后端会校验未知 code、报表类型不匹配、重复 code 与缺失 required line items。前端在本 story 只需建立结构化编辑基础，不要求把全部业务校验前移。

## 下一步建议

当本 story 完成后，最自然的下一步是进入 `E2-S2：完善导入前校验与样例模板能力`，在已建立的双模式编辑器基础上继续补：

- 前端可确定的必填项与结构校验
- 推荐模板与恢复模板体验
- 更明确的 JSON 语法错误和业务校验错误区分
