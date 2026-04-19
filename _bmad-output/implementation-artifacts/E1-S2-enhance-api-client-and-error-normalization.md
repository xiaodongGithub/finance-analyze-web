# Story E1-S2：增强 API client 与错误归一化处理

## Story Header

- Story ID：`E1-S2`
- Epic：`E1 - 前端工程基础加固`
- 状态：`已实现待验收`
- 优先级：`最高`
- Sprint：`sprint-1`

## Story 陈述

作为前端实现团队，
我们需要把页面里重复出现的错误识别、类型区分和消息拼装逻辑收敛到共享层，
从而让 API 调用错误的表现更一致，也为后续测试与更多页面扩展打下稳定基础。

## 本轮实现范围

- 在 `src/lib/api.ts` 中补充统一错误模型与归一化入口
- 区分后端标准错误、网络错误、非标准 HTTP 错误、未知错误
- 为页面提供统一的错误对象结构，而不是各页自己拼接字符串
- 新增统一的错误展示组件，减少页面层重复 JSX

## 实现结果

### 1. API 层新增统一错误模型

已在 `src/lib/api.ts` 中新增：

- `RequestErrorInfo`
- `RequestErrorKind`
- `ApiHttpError`
- `ApiNetworkError`
- `createRequestError(...)`
- `normalizeRequestError(...)`

其中重点能力包括：

- 标准后端错误响应继续通过 `ApiClientError` 保留
- 非标准 HTTP 错误统一转成 `ApiHttpError`
- 网络连接失败统一转成 `ApiNetworkError`
- 页面侧只需接收 `normalizeRequestError(...)` 的结果

### 2. 页面层接入统一错误组件

已新增：

- `src/components/RequestErrorMessage.tsx`

该组件基于 `PageMessage` 渲染统一的错误标题、说明和细节列表。

### 3. 已完成接入的页面

- `src/pages/ImportPage.tsx`
- `src/pages/ImportStatusPage.tsx`
- `src/pages/CompanyWorkspacePage.tsx`
- `src/pages/AnalysisPage.tsx`
- `src/pages/ComparisonPage.tsx`

这些页面已经不再分别编写：

- `instanceof ApiClientError`
- `instanceof Error`
- fallback message 字符串拼接

而是统一改为：

- 表单输入类错误使用 `createRequestError(...)`
- 请求异常统一使用 `normalizeRequestError(...)`

## 验收对应关系

- API client 对标准后端错误响应有统一处理入口：
  已完成，入口位于 `src/lib/api.ts`
- 页面层无需重复拼接相同格式的错误消息：
  已完成，页面改为消费统一错误对象和共享错误组件
- 未知错误、网络错误、后端校验错误三类情况有明确区分：
  已完成，并补充了非标准 HTTP 错误分支
- 不改变现有后端接口调用方式：
  已完成，请求路径与方法未改动

## 验证结果

- `npm run build`
- `npm run lint`

均已通过。

## 下一步建议

建议继续进入 `E1-S3：建立前端测试脚手架与样例夹具`，
优先为当前已经完成的错误归一化逻辑和至少一个页面成功场景建立最小测试覆盖。
