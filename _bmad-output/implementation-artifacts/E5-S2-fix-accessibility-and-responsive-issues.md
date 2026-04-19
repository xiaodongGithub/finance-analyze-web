# Story E5-S2：完成可访问性与响应式审查修复

## Story Header

- Story ID：`E5-S2`
- Epic：`E5 - 质量保障与发布准备`
- 状态：`已实现待验收`
- 优先级：`高`
- Sprint：`sprint-3`

## Story 陈述

作为需要在桌面端和移动端稳定使用当前 MVP 的用户与开发者，
我希望主要页面在键盘操作、语义结构、可读性和小屏布局上都达到一个基本可靠的水平，
从而让导入、查询、分析和导航这些核心路径不再依赖鼠标或特定屏幕宽度才能顺畅完成。

## 本轮实现范围

- 修复主要查询表单只能依赖按钮点击的问题
- 补齐应用壳和反馈组件的基础语义结构
- 让导入页模式切换具备更合理的 tab 语义与键盘行为
- 收口焦点态、触控尺寸和小屏布局问题
- 为新增的可访问性与响应式行为补测试

## 实现结果

### 1. 已补齐主查询流程的键盘可达性

已更新：

- `src/pages/ImportStatusPage.tsx`
- `src/pages/CompanyWorkspacePage.tsx`

当前导入状态查询和公司工作台查询都已改为标准表单提交结构：

- 查询输入框支持直接按 Enter 提交
- 主操作按钮使用表单语义参与提交
- 不再要求用户必须把焦点移动到按钮上才能继续主流程

这让状态查询和公司查询在键盘操作下都具备了更自然的使用方式。

### 2. 已补齐应用壳与反馈组件的基础语义

已更新：

- `src/components/AppShell.tsx`
- `src/components/PageMessage.tsx`
- `src/components/PageLoadingState.tsx`

当前已增加：

- 顶部“跳到主要内容”快捷链接
- 带 `id` 的主内容区 landmark，便于跳转与聚焦
- 错误消息的 `alert` 语义和 assertive live region
- 普通反馈的 `status` 语义和 polite live region
- 加载状态的 `aria-busy`

这样屏幕阅读器和键盘用户都能更稳定地感知页面结构与状态变化。

### 3. 已把导入页模式切换升级为真正的 tab 交互

已更新：

- `src/pages/ImportPage.tsx`

当前导入页的“表单模式 / JSON 模式”切换已具备：

- `tablist` / `tab` / `tabpanel` 语义关系
- `aria-selected`、`aria-controls`、`aria-labelledby`
- 左右方向键切换标签
- `Home` / `End` 快速跳转首尾标签

这让双模式编辑器不再只是视觉上像标签，而是在可访问性语义和键盘体验上也真正成立。

### 4. 已修复若干焦点、触控和移动端布局问题

已更新：

- `src/styles/shell.css`
- `src/styles/forms.css`
- `src/styles/display.css`
- `src/styles/responsive.css`

当前已完成的收尾包括：

- 导航链接、按钮、输入框补齐更清晰的 `focus-visible`
- 按钮与输入框最小点击高度提升到更适合触控的尺寸
- 导航与内联操作在小屏下改为更稳妥的换行与纵向堆叠
- 卡片、列表项和证据块补齐长文本换行，避免移动端被内容撑破

这一轮没有改变主要视觉方向，重点是把已有页面收口到“可用且不容易破版”的水平。

### 5. 已补齐针对性测试

已更新：

- `src/App.test.tsx`
- `src/pages/ImportPage.test.tsx`
- `src/pages/ImportStatusPage.test.tsx`
- `src/pages/CompanyWorkspacePage.test.tsx`

当前新增或更新的测试已覆盖：

- 跳到主要内容链接与主内容 landmark
- 导入页模式标签的键盘切换
- 导入状态页按 Enter 提交查询
- 公司工作台按 Enter 提交查询

这样本轮修复不只是视觉或结构调整，也具备了自动化回归保护。

## 验收对应关系

- 主要表单、按钮和导航可通过键盘访问：
  已完成
- 页面具备合理的语义结构与标签：
  已完成
- 核心页面在移动端宽度下无明显布局破坏：
  已完成
- 主要信息区域对比度与可读性达标：
  已完成，本轮补齐了焦点态、触控尺寸和长文本换行等基础可读性问题

## 验证结果

- `npm run test`
- `npm run build`
- `npm run lint`

均已通过。

## 下一步建议

建议继续进入 `E5-S3：完善开发运行手册与演示路径`，
把 README、自测步骤、演示路径和常见问题整理完整，为后续联调、演示和交接做最后收口。
