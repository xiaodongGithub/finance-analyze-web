# finance-analyze-web

基于 React + TypeScript + Vite 的财务分析前端项目，用于承接同级目录中 `finance-analyze` 后端已经实现的导入、状态查询、单期分析和多期对比接口。

## 项目定位

当前前端主路径围绕一条完整分析闭环展开：

- 导入财务报表
- 查询导入状态
- 打开公司工作台
- 查看单期分析
- 查看多期对比

Vite 开发服务已内置 `/api` 代理，本地联调时默认转发到 `http://localhost:8080`，避免额外处理 CORS。

## 仓库关系

本仓库默认和后端仓库平级放置：

```text
workspace/code/
├─ finance-analyze
└─ finance-analyze-web
```

如果你的目录结构不同，也可以继续使用，只要后端服务能被当前前端代理访问即可。

## 快速开始

1. 先启动同级 `finance-analyze` 后端服务。
   如果你还没启动后端，请先在后端仓库里按它自己的运行说明把 Spring Boot 服务跑起来。
2. 安装依赖：

```bash
npm install
```

3. 如果后端不在默认地址 `http://localhost:8080`，请新建 `.env.local` 并覆盖代理目标：

```bash
cp .env.example .env.local
```

然后修改：

```dotenv
VITE_API_TARGET=http://localhost:8081
```

4. 启动前端开发环境：

```bash
npm run dev
```

5. 打开终端提示的本地地址，默认通常是：

```text
http://localhost:5173
```

## 环境变量

当前项目只使用一个运行时环境变量：

| 变量名 | 默认值 | 用途 |
| --- | --- | --- |
| `VITE_API_TARGET` | `http://localhost:8080` | Vite 开发代理的后端目标地址，所有 `/api/*` 请求都会转发到这里 |

补充约定：

- 推荐把本地覆盖写在 `.env.local`
- 修改 `.env.local` 后需要重启 `npm run dev`
- 生产构建本身不注入这个代理变量，`VITE_API_TARGET` 主要用于本地开发代理

## 常用命令

```bash
npm run dev
```

启动本地开发服务器。

```bash
npm run build
```

执行 TypeScript 构建校验并产出生产构建。

```bash
npm run preview
```

本地预览生产构建结果。

```bash
npm run lint
```

运行 ESLint。

```bash
npm run test
```

运行全部 Vitest 测试。

```bash
npm run test:mvp
```

只运行主流程回归测试，适合快速确认“导入 -> 状态 -> 工作台 -> 单期分析 -> 多期对比”是否仍然可用。

```bash
npm run test:watch
```

以监听模式运行测试。

```bash
npm run verify
```

依次运行 `lint -> test -> build`，适合作为提交前自检命令。

## 可复现的演示路径

### 路径 A：无后端快速演示

这条路径完全基于 mock fixtures，适合演示主流程、校验 UI 路由和自测页面串联，不依赖本地后端环境。

1. 安装依赖：

```bash
npm install
```

2. 运行主流程回归：

```bash
npm run test:mvp
```

3. 当前这条测试会按固定夹具跑通以下路径：

- 导入页提交
- 导入状态页查询
- 公司工作台加载
- 单期分析页打开
- 多期对比页打开

4. 相关 mock 数据位于：

- `src/test/fixtures/api.ts`

这条路径适合在没有启动后端时，快速说明“这个前端现在能做什么”。

### 路径 B：本地联调演示

这条路径使用真实后端接口，适合联调、录屏和现场演示。

1. 启动同级 `finance-analyze` 后端。
2. 在当前仓库启动前端：

```bash
npm run dev
```

3. 打开 `http://localhost:5173/imports/new`。
4. 保持页面默认草稿，或显式应用“完整年度模板”。
   当前默认样例定义在 `src/lib/samplePayload.ts`。
5. 点击提交，记录页面返回的：

- `importId`
- `companyId`
- `periodId`

6. 打开导入状态页，确认状态进入成功态；当前后端本地链路通常返回 `ANALYSIS_COMPLETED`，前端也兼容 `SUCCEEDED`。
7. 从状态页进入公司工作台，确认公司期间列表正常加载。
8. 从工作台进入最新单期分析，确认指标、观察项和事实明细已生成。
9. 再进入多期对比页，确认当前期间和上期对比视图可正常展示。

如果你只想验证最小可用导入，可以在导入页选择“最小指标模板”，它只保留当前 `v1` 指标计算所需的必需科目。

## 当前页面路由

- `/`：项目概览与主流程入口
- `/imports/new`：提交标准化财务导入请求
- `/imports/status`：通过 `importId` 查询导入状态
- `/imports/:importId`：查看指定导入结果
- `/companies`：打开公司工作台
- `/companies/:companyId`：加载指定公司的期间列表
- `/companies/:companyId/analysis/:periodId`：查看单期分析
- `/companies/:companyId/analysis/compare`：查看多期对比

## 测试与夹具说明

项目已经接入 `Vitest + Testing Library + jsdom`。

当前自动化测试覆盖重点包括：

- 导入页成功提交与模式切换
- 导入状态页查询、状态摘要与键盘提交
- 公司工作台三种主要状态与键盘提交
- 单期分析页与多期对比页主要展示逻辑
- App 级主流程回归

主要夹具位于：

- `src/test/fixtures/api.ts`

如果你想先判断问题是“前端逻辑回归”还是“本地后端未就绪”，可以先运行：

```bash
npm run test:mvp
```

如果这条命令通过，而浏览器联调失败，通常说明问题更可能出在后端环境、代理目标或本地数据状态上。

## 常见问题与排查方式

### 1. 页面发起请求后直接报网络错误

优先检查：

- 后端服务是否真的已经启动
- 后端端口是否仍是 `8080`
- `.env.local` 里的 `VITE_API_TARGET` 是否写对
- 修改环境变量后是否重启了 `npm run dev`

### 2. 导入页能提交，但状态页一直停留在处理中

优先检查：

- 后端异步处理日志里是否出现校验失败或分析异常
- 导入状态页展示的 `message` 是否返回了后端错误提示
- 是否使用了当前后端尚不支持的 JSON 结构

如果只是处理尚未完成，可以在状态页等待自动刷新或手动刷新。

### 3. 公司工作台或分析页提示数据不存在

优先检查：

- 你输入的 `companyId`、`periodId` 是否来自本次最新导入结果
- 导入是否已经成功完成，而不是仍处于处理中或失败
- 当前后端数据库是否被重置，导致旧 ID 失效

### 4. 修改了 `.env.local`，但前端仍然请求旧地址

Vite 会在启动时读取环境变量。
修改 `.env.local` 后，需要停止并重新启动 `npm run dev`。

### 5. 不确定是代码问题还是本地环境问题

建议按下面顺序判断：

1. 先运行 `npm run test:mvp`
2. 再运行 `npm run verify`
3. 如果自动化测试通过，再回到浏览器联调排查后端环境与数据问题

## 提交前最小检查清单

在准备提交、联调或演示前，至少确认一次：

```bash
npm run verify
```

如果你要做现场演示，建议额外提前跑一遍：

```bash
npm run test:mvp
```

## 说明

- 当前前端默认对齐同级 `finance-analyze` 后端返回的数据结构
- 文档默认使用 UTF-8 编码与中文内容维护
- 示例导入 payload 与测试夹具都已内置在仓库内，不需要手动临时拼装 JSON
# finance-analyze-web
