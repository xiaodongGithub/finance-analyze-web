# 产品需求文档

## 文档控制

- 项目：`finance-analyze-web`
- 文档：`财务分析前端 MVP PRD`
- 状态：草稿 `v0.1`
- 日期：`2026-04-17`
- 语言：简体中文（UTF-8）
- 输入来源：
  - `../finance-analyze/_bmad-output/planning-artifacts/financial-analysis-prd.md`
  - `../finance-analyze/_bmad-output/planning-artifacts/financial-analysis-architecture.md`
  - `../finance-analyze/src/main/java/.../controller/*`

## 执行摘要

`finance-analyze-web` 是面向分析用户的前端应用，用来承接现有 `finance-analyze` 后端已经实现的财务分析 API。  
MVP 的目标不是重新设计业务能力，而是把现有后端流程转化为可以在浏览器中直接使用的工作流，包括：导入标准化财务报表、查看导入状态、浏览公司期间、打开单期分析以及查看多期对比。

## 产品目标

把当前后端 API 能力转换成一个可直接使用的浏览器工作台，让财务学习者、自主投资者和内部工具开发者无需手工发送 HTTP 请求，也能完成完整分析流程。

## 非目标

- 投资组合管理
- 多公司筛选与排序
- OCR 或 PDF 解析
- 自动生成叙述型分析报告
- `v1` 阶段的登录鉴权与多人协作

## 目标用户

- 主要用户：已经理解基础财务报表，希望通过界面更快完成分析的用户
- 次要用户：希望通过浏览器界面验证后端行为的开发者

## 核心用户流程

1. 用户打开导入页面，提交一个公司单个期间的标准化 JSON。
2. 系统返回 `importId`、`companyId` 和 `periodId`。
3. 用户进入导入状态页面，确认处理是否完成，并查看后端返回的结果细节。
4. 用户进入公司工作台，查看该公司的可用期间列表。
5. 用户选择一个期间，查看指标、事实明细和观察结果。
6. 用户切换到多期对比页面，对比不同期间的趋势变化。

## MVP 页面范围

### 1. 概览页

- 说明当前前端与后端能力的对齐关系
- 展示主要页面入口和 API 映射
- 提供进入导入流和公司工作台的快捷入口

### 2. 导入页

- 提供标准化 JSON 请求体输入区域
- 预置参考后端回归测试的示例 payload
- 调用 `POST /api/v1/imports/financial-statements`
- 成功后展示关键返回 ID 和下一步跳转入口
- 失败时展示后端返回的字段级校验错误

### 3. 导入状态页

- 允许输入 `importId`
- 调用 `GET /api/v1/imports/{importId}`
- 展示状态、时间戳、来源引用、提示信息、`resultDetails` 和 `rawPayload`

### 4. 公司工作台页

- 允许输入 `companyId`
- 调用 `GET /api/v1/companies/{companyId}/periods`
- 展示公司身份信息和全部可用期间
- 提供进入单期分析与多期对比的跳转入口

### 5. 单期分析页

- 调用 `GET /api/v1/companies/{companyId}/analysis/{periodId}`
- 展示内容包括：
  - 期间元数据
  - 指标卡片
  - 带严重级别的观察结果
  - 事实汇总表
  - 分析运行元数据

### 6. 多期对比页

- 调用 `GET /api/v1/companies/{companyId}/analysis/compare`
- 以期间为单位展示：
  - 当前值、上期值和差值
  - 差值状态
  - 观察结果
  - 运行信息

## UX 原则

- 可解释性优先：公式、观察编码和证据应当可见
- 分析工作流优先：整体体验应更像工作台，而不是宣传页
- 渐进式导航：允许直接输入 ID，但主流程应尽量通过页面链接自然前进
- 失败可恢复：后端校验错误与资源不存在状态必须清晰可见、便于下一步操作

## 技术决策

- 框架：React + TypeScript + Vite
- 路由：与后端资源结构对齐的前端路由
- 数据访问：浏览器 `fetch` + 轻量 API client
- 本地集成：Vite 代理转发 `/api` 到后端服务
- 样式方案：自定义 CSS，保持明确的数据产品风格，`v1` 不依赖 UI 组件库

## 后续待决事项

- 是否在原始 JSON 导入之外增加表单化导入编辑器
- 是否在多期对比页中加入图表视图
- 是否在本地存储中保留最近访问的公司与导入记录
