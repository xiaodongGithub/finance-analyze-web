# finance-analyze-web 使用文档

## 文档说明

这份文档面向日常使用和联调，重点回答几个最常见的问题：

- 前端应该怎么启动
- 测试应该用哪个命令
- 主流程应该怎么走
- 和本地后端怎么联调

如果你想看更完整的项目说明、环境变量和演示路径，可以再配合阅读 [README.md](/Users/sunxiaodong/workspace/code/finance-analyze-web/README.md)。

## 一句话结论

最常用的两个命令是：

```bash
npm run dev
```

启动前端开发服务器，用来看页面和联调。

```bash
npm run test
```

运行全部自动化测试，用来检查代码有没有回归。

补充：

- 不是 `npm dev`
- 正确写法是 `npm run dev`

## 适用场景

### 1. 我想把页面跑起来

用：

```bash
npm run dev
```

这会启动 Vite 开发服务器，默认本地地址通常是：

```text
http://localhost:5173
```

### 2. 我想检查代码有没有坏

用：

```bash
npm run test
```

这会执行全部 Vitest 测试。

### 3. 我只想快速确认主流程还能跑

用：

```bash
npm run test:mvp
```

这条命令只验证一条主路径：

- 导入
- 状态查询
- 公司工作台
- 单期分析
- 多期对比

### 4. 我想一次做完整自检

用：

```bash
npm run verify
```

这会顺序执行：

- `npm run lint`
- `npm run test`
- `npm run build`

## 启动步骤

### 前提条件

当前仓库默认和后端仓库平级放置：

```text
workspace/code/
├─ finance-analyze
└─ finance-analyze-web
```

前端本地开发默认会把 `/api/*` 代理到：

```text
http://localhost:8080
```

所以通常需要先启动后端 `finance-analyze`。

### 第一步：安装依赖

```bash
npm install
```

### 第二步：启动后端

请到同级后端仓库 `finance-analyze` 中启动 Spring Boot 服务。

推荐直接使用：

```bash
cd ../finance-analyze
export JAVA_HOME=/Users/sunxiaodong/software/jdks/jdk-26.jdk/Contents/Home
./mvnw clean spring-boot:run -Dspring-boot.run.profiles=local
```

这样可以顺手清掉本地旧的 `target/` 产物，减少联调时遇到奇怪运行时错误的概率。

### 第三步：启动前端

```bash
npm run dev
```

### 第四步：打开页面

通常访问：

```text
http://localhost:5173
```

## 本地联调

### 默认联调地址

默认代理目标：

```text
http://localhost:8080
```

如果你的后端不是这个端口，可以在项目根目录创建 `.env.local`：

```bash
cp .env.example .env.local
```

然后修改：

```dotenv
VITE_API_TARGET=http://localhost:8081
```

修改后要重启：

```bash
npm run dev
```

## 主流程怎么用

### 1. 导入财务报表

页面：

```text
/imports/new
```

你可以：

- 使用表单模式录入
- 切换到 JSON 模式直接编辑请求体
- 套用完整年度模板或最小指标模板

提交成功后会拿到：

- `importId`
- `companyId`
- `periodId`

### 2. 查询导入状态

页面：

```text
/imports/status
```

或直接打开：

```text
/imports/:importId
```

这里可以看到：

- 当前导入状态
- 结果摘要
- 原始载荷摘要
- 后续跳转入口

本地后端完成分析后通常会返回 `ANALYSIS_COMPLETED`，页面会把它识别为“已完成”。

### 3. 打开公司工作台

页面：

```text
/companies
```

输入 `companyId` 后可以查看：

- 公司是否存在
- 是否已有期间
- 最近访问记录
- 进入单期分析或多期对比的入口

### 4. 查看单期分析

页面：

```text
/companies/:companyId/analysis/:periodId
```

可以查看：

- 指标
- 观察项
- 事实明细
- 运行元数据

### 5. 查看多期对比

页面：

```text
/companies/:companyId/analysis/compare
```

可以查看：

- 多期指标表格
- 趋势图表
- 观察时间线
- 各期间观察详情

## 常用命令速查

```bash
npm run dev
```

启动前端开发环境。

```bash
npm run test
```

运行全部测试。

```bash
npm run test:mvp
```

只跑主流程回归。

```bash
npm run test:watch
```

测试监听模式。

```bash
npm run lint
```

运行 ESLint。

```bash
npm run build
```

执行生产构建。

```bash
npm run verify
```

执行完整自检。

## 推荐使用方式

### 日常开发

推荐同时开两个终端：

终端 1：

```bash
npm run dev
```

终端 2：

```bash
npm run test:watch
```

### 提交前

推荐执行：

```bash
npm run verify
```

### 只想快速确认主链路

推荐执行：

```bash
npm run test:mvp
```

## 常见问题

### 页面打不开

先检查：

- 有没有执行 `npm run dev`
- 终端里有没有报错
- 当前访问地址是不是 Vite 输出的本地地址

### 页面能打开，但请求失败

先检查：

- 后端有没有启动
- 后端端口是不是 `8080`
- `.env.local` 里的 `VITE_API_TARGET` 是否正确
- 修改环境变量后是否重启了前端

### 导入、单期分析能用，但多期对比突然返回 500

如果后端日志里出现类似下面的字样：

- `java.lang.Record`
- `List.copyOf`
- `Unresolved compilation problems`

通常不是前端请求写错了，而是后端本地 `target/` 里的 class 产物脏了。

回到后端仓库执行：

```bash
cd ../finance-analyze
export JAVA_HOME=/Users/sunxiaodong/software/jdks/jdk-26.jdk/Contents/Home
./mvnw clean spring-boot:run -Dspring-boot.run.profiles=local
```

重启后再重新走一遍：

- 导入
- 状态查询
- 公司工作台
- 单期分析
- 多期对比

### 不知道该用 `dev` 还是 `test`

可以直接这样记：

- 看页面，用 `npm run dev`
- 查回归，用 `npm run test`
- 做完整自检，用 `npm run verify`

## 当前项目建议

如果你现在是第一次跑这个项目，最顺的顺序是：

1. 启动后端 `finance-analyze`
2. 在当前仓库执行 `npm run dev`
3. 浏览器打开 `/imports/new`
4. 跑一遍导入 -> 状态 -> 工作台 -> 单期分析 -> 多期对比
5. 提交前执行 `npm run verify`
