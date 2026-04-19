# Story E1-S3：建立前端测试脚手架与样例夹具

## Story Header

- Story ID：`E1-S3`
- Epic：`E1 - 前端工程基础加固`
- 状态：`已实现待验收`
- 优先级：`最高`
- Sprint：`sprint-1`

## Story 陈述

作为前端实现团队，
我们需要为当前项目补上最小可用的自动化测试基础，
从而在继续推进导入编辑器、前端校验和工作台增强时，能够更快发现回归问题。

## 本轮实现范围

- 引入可执行的前端测试命令
- 建立 `Vitest + Testing Library + jsdom` 测试栈
- 为核心 API 返回结构准备可复用样例夹具
- 提供至少一个页面成功场景和一个页面失败场景测试
- 把测试运行方式记录到项目文档中

## 实现结果

### 1. 新增测试命令与配置

已更新：

- `package.json`
- `vite.config.ts`

新增命令：

- `npm run test`
- `npm run test:watch`

测试配置使用：

- `Vitest`
- `@testing-library/react`
- `@testing-library/jest-dom`
- `@testing-library/user-event`
- `jsdom`

### 2. 新增测试基础文件

已新增：

- `src/test/setup.ts`
- `src/test/fixtures/api.ts`

其中 `src/test/fixtures/api.ts` 已提供可复用样例数据，包括：

- 导入受理响应
- 导入状态响应
- 公司期间列表响应
- 单期分析响应
- 多期对比响应
- 标准后端校验错误响应

### 3. 已补充自动化测试

已新增：

- `src/lib/api.test.ts`
- `src/pages/ImportPage.test.tsx`
- `src/pages/AnalysisPage.test.tsx`

覆盖内容如下：

- 成功场景：
  - 导入页提交成功后展示受理结果与后续入口
- 失败场景：
  - 单期分析页在网络异常时展示统一错误提示
- 共享层能力：
  - 错误归一化逻辑对后端校验错误和网络错误的识别

## 验收对应关系

- 项目中存在可执行的前端测试命令：
  已完成
- 至少覆盖一个页面成功场景与一个失败场景：
  已完成
- 为导入、状态、分析或对比准备可复用的 mock 数据：
  已完成
- 测试运行方式记录到项目文档中：
  已完成，已更新 `README.md`

## 验证结果

- `npm run test`
- `npm run build`
- `npm run lint`

均已通过。

## 下一步建议

建议继续进入 `E2-S1：增加表单化导入编辑器`，
在现有测试基础上优先补导入页双模式交互的基础覆盖。
