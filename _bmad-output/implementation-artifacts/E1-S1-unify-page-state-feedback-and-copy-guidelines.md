# Story E1-S1：统一页面状态反馈与文案规范

## Story Header

- Story ID：`E1-S1`
- Epic：`E1 - 前端工程基础加固`
- 状态：`已实现待验收`
- 优先级：`最高`
- Sprint：`sprint-1`

## Story 陈述

作为前端产品与实现团队，  
我们需要统一当前各页面的加载态、错误态、空态、成功反馈以及主要中文文案，  
从而让 `finance-analyze-web` 在继续扩展前先具备一致、清晰、可演示的基础用户体验。

## 为什么这个 Story 存在

当前前端代码已经可运行，但页面反馈和文案仍存在明显不一致：

- 多个页面分别维护自己的加载、错误和空态块
- 页面中仍有中英文混用文案
- 同类反馈没有统一样式和结构约束
- 如果在此基础上继续扩展交互，重复逻辑和体验割裂会进一步放大

这个 story 的目的不是做大规模视觉重构，而是先把基础的页面反馈模式和中文表达统一下来，为后续所有 story 提供一致底座。

## 来源输入

- `_bmad-output/planning-artifacts/finance-analyze-web-prd.md`
- `_bmad-output/planning-artifacts/finance-analyze-web-architecture.md`
- `_bmad-output/planning-artifacts/finance-analyze-web-epics-and-stories.md`
- `_bmad-output/planning-artifacts/finance-analyze-web-implementation-readiness.md`
- `_bmad-output/implementation-artifacts/sprint-status.yaml`
- `_bmad-output/implementation-artifacts/sprint-1-foundation-and-import-hardening.md`
- `src/App.tsx`
- `src/components/AppShell.tsx`
- `src/pages/HomePage.tsx`
- `src/pages/ImportPage.tsx`
- `src/pages/ImportStatusPage.tsx`
- `src/pages/CompanyWorkspacePage.tsx`
- `src/pages/AnalysisPage.tsx`
- `src/pages/ComparisonPage.tsx`
- `src/index.css`

## 依赖

- 无

## 范围

### In Scope

- 统一页面级加载态展示方式
- 统一页面级错误态展示方式
- 统一页面级空态展示方式
- 统一关键成功反馈的视觉和文案结构
- 把主要页面标题、按钮、提示和辅助文案收敛为中文
- 提炼最小可复用的状态反馈组件或模式

### Out Of Scope

- 引入新的业务接口
- 调整页面信息架构
- 表单化导入编辑器
- 图表组件
- 大规模设计系统或样式分层重构
- 全量重写页面视觉风格

## 本 Story 锁定的决策

- 当前阶段优先统一“反馈模式”和“文案语言”，不进行大规模 UI 重做。
- 中文作为默认界面语言，主要用户可见文案不再保留英文表达。
- 页面级状态反馈可以抽取为轻量复用组件，但不需要引入新的 UI 库。
- 所有页面都必须显式展示加载、错误或空状态，不允许静默失败。

## 验收标准

### AC1

- 页面级加载、错误、空态展示方式统一

### AC2

- 主要操作按钮和状态提示统一使用中文文案

### AC3

- 导入页、状态页、工作台页、分析页、对比页不再各自定义风格不一致的反馈块

### AC4

- 不影响当前已有路由、跳转和 API 调用行为

## 当前问题清单

下面这些现象说明该 story 具有直接价值：

- 首页仍保留大量英文标题与说明，例如：
  - `Frontend MVP`
  - `Start With Import`
  - `Open Company Workspace`
- 导入页中仍存在：
  - `Import accepted`
  - `Submission failed`
  - `Reset Sample`
- 状态页中仍存在：
  - `Load Status`
  - `Create Another Import`
  - `Overview`
  - `Result Details`
- 分析页和对比页中也存在：
  - `Single Period Analysis`
  - `Open Comparison`
  - `Coverage`
  - `Back To Company Workspace`

此外，不同页面虽然都使用了 `message` / `empty-card` 等样式块，但使用方式和文案语气还没有完全统一。

## 建议实现方式

### 方案 1：抽取统一状态反馈组件

建议至少抽出以下一种或多种轻量组件：

- `PageMessage`
- `PageEmptyState`
- `PageLoadingState`

这些组件可以：

- 统一标题、正文、辅助动作按钮结构
- 统一样式类和语义结构
- 降低页面里重复 JSX 片段

### 方案 2：建立页面文案统一规则

建议对以下类型文案统一规范：

- 页面标题
- 操作按钮
- 加载提示
- 错误提示
- 空数据提示
- 成功反馈
- 返回/跳转入口文案

建议优先中文化这些页面：

- `HomePage`
- `ImportPage`
- `ImportStatusPage`
- `CompanyWorkspacePage`
- `AnalysisPage`
- `ComparisonPage`

### 方案 3：保留最小修改边界

这个 story 的重点是稳定统一，而不是彻底重构。  
因此建议：

- 尽量不改动已有 API 请求逻辑
- 尽量不改变页面已有的核心布局结构
- 先统一最显眼、最常用的反馈区域

## 候选修改文件

- `src/components/AppShell.tsx`
- `src/pages/HomePage.tsx`
- `src/pages/ImportPage.tsx`
- `src/pages/ImportStatusPage.tsx`
- `src/pages/CompanyWorkspacePage.tsx`
- `src/pages/AnalysisPage.tsx`
- `src/pages/ComparisonPage.tsx`
- `src/index.css`

如果需要新增轻量组件，可新增：

- `src/components/PageMessage.tsx`
- `src/components/PageEmptyState.tsx`
- `src/components/PageLoadingState.tsx`

如果需要统一文案常量，也可新增：

- `src/lib/copy.ts`

## 任务拆解

### 任务 1：梳理所有用户可见的英文与混用文案

- 盘点各页面的英文标题、按钮和状态提示
- 确定统一中文表达
- 保证相同语义在不同页面使用相同表述

### 任务 2：统一页面状态反馈结构

- 为加载、错误、空态定义一致的展示结构
- 尽量减少页面中的重复 JSX
- 统一操作按钮摆放方式和层级关系

### 任务 3：替换主要页面文案为中文

- 替换首页、导入页、状态页、工作台页、分析页和对比页中的主要英文文案
- 保持核心业务语义准确
- 保留少量技术术语仅在确有必要时使用英文

### 任务 4：收敛样式类的使用方式

- 保持现有视觉方向不变
- 统一 `message`、`empty-card`、按钮与标题块的使用方式
- 避免新增另一套并行的反馈样式体系

### 任务 5：验证不影响现有主路径

- 确认导入、状态查询、工作台、单期分析、多期对比仍可正常工作
- 确认中文化和反馈抽取没有破坏导航与 API 行为

## 测试说明

本 story 的最低验证应包括：

- 构建通过：
  - `npm run build`
- lint 通过：
  - `npm run lint`
- 手工验证以下页面的状态展示：
  - 首页
  - 导入页成功/失败反馈
  - 导入状态页空查询/错误查询/成功查询
  - 公司工作台空态与成功态
  - 单期分析页加载/错误/成功态
  - 多期对比页加载/错误/成功态

如果本轮已经有测试基础可用，也应补充至少一个状态反馈相关测试。

## 本轮实施结果

- 已新增轻量页面反馈组件：
  - `src/components/PageMessage.tsx`
  - `src/components/PageEmptyState.tsx`
  - `src/components/PageLoadingState.tsx`
- 已统一以下页面的主要状态展示结构与中文文案：
  - `src/components/AppShell.tsx`
  - `src/pages/HomePage.tsx`
  - `src/pages/ImportPage.tsx`
  - `src/pages/ImportStatusPage.tsx`
  - `src/pages/CompanyWorkspacePage.tsx`
  - `src/pages/AnalysisPage.tsx`
  - `src/pages/ComparisonPage.tsx`
- 已补充格式化辅助能力，用于把部分后端枚举值转换成更适合中文界面的展示文本：
  - `src/lib/formatters.ts`
- 已补充必要样式收口，避免出现并行的第二套反馈样式：
  - `src/index.css`
- 已完成基础验证：
  - `npm run build`
  - `npm run lint`

## 风险

- 如果一次性把所有视觉细节都纳入，story 范围可能过大
- 仅替换文案但不统一结构，会导致问题只“表面解决”
- 如果抽象过度，可能引入一层不必要的组件复杂度

## 给实现者的说明

- 优先统一体验，不追求这一步就把页面组件体系完全重构
- 中文文案应自然、简洁、面向最终用户，而不是把英文逐字硬翻译
- 保持当前路由与 API 行为不变
- 抽象组件时只做最小必要抽取，避免过度工程化

## Story 交接

如果本 story 顺利完成，下一步 story 应为：

- `E1-S2：增强 API client 与错误归一化处理`

完成后仓库应具备的状态：

- 页面状态反馈结构更一致
- 主要用户可见文案已统一为中文
- 后续 story 可以基于统一反馈模式继续推进
