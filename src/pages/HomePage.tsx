import { Link } from 'react-router-dom'

const primaryRoutes = [
  {
    label: '导入财务报表',
    path: 'POST /api/v1/imports/financial-statements',
    description: '提交单个公司期间的标准化 JSON，并触发校验、入库、指标计算和观察项生成。',
  },
  {
    label: '查询导入状态',
    path: 'GET /api/v1/imports/{importId}',
    description: '查看后端返回的异步处理状态、时间戳和结果摘要。',
  },
  {
    label: '列出公司期间',
    path: 'GET /api/v1/companies/{companyId}/periods',
    description: '加载公司已有的全部报告期间，作为进入分析页前的导航骨架。',
  },
  {
    label: '查看单期分析',
    path: 'GET /api/v1/companies/{companyId}/analysis/{periodId}',
    description: '展示单个期间的事实、指标、观察项和分析任务元数据。',
  },
  {
    label: '查看多期对比',
    path: 'GET /api/v1/companies/{companyId}/analysis/compare',
    description: '对比多期间指标变化，并保留观察项上下文，帮助快速判断趋势。',
  },
]

const starterSteps = [
  {
    title: '1. 提交一份导入载荷',
    description: '先在导入页把标准化 JSON 直接提交给后端。当前示例载荷与后端回归测试数据结构保持一致。',
  },
  {
    title: '2. 记录返回的关键 ID',
    description: '导入响应会返回导入 ID、公司 ID 和期间 ID，它们会成为后续页面跳转的主线。',
  },
  {
    title: '3. 打开单期和多期视图',
    description: '导入成功后，先在公司工作台列出期间，再进入单期分析，最后切换到多期对比。',
  },
]

export function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="hero__headline">
          <p className="eyebrow">前端 MVP</p>
          <h1>从后端能力出发，先做一套能跑通分析闭环的前端。</h1>
          <p>
            这版前端以“导入 JSON → 查看导入状态 → 列出期间 → 打开单期分析 → 查看多期对比”为主路径，
            直接对应后端当前已经实现的 API，而不是先堆一套只会展示静态卡片的页面。
          </p>

          <div className="inline-actions spacer-top">
            <Link className="button" to="/imports/new">
              从导入开始
            </Link>
            <Link className="button button--secondary" to="/companies">
              打开公司工作台
            </Link>
          </div>

          <div className="hero-points">
            <div>
              <strong>后端优先对齐</strong>
              页面模型直接对齐后端响应结构，减少联调时的数据重塑成本。
            </div>
            <div>
              <strong>可解释的分析结果</strong>
              指标、公式、观察项和证据都会暴露在页面中，而不是只给一个黑盒分数。
            </div>
            <div>
              <strong>可直接联调的开发闭环</strong>
              Vite 开发服务已内置 `/api` 代理，本地联调时不需要先处理 CORS。
            </div>
          </div>
        </div>

        <div className="hero__aside">
          <div className="surface surface--accent">
            <p className="eyebrow">当前闭环</p>
            <h3>今天就能跑起来的前端范围</h3>
            <div className="chip-row spacer-top">
              <span className="chip chip--success">导入流程</span>
              <span className="chip chip--success">状态追踪</span>
              <span className="chip chip--success">期间选择</span>
              <span className="chip chip--success">单期分析</span>
              <span className="chip chip--success">多期对比</span>
            </div>
          </div>

          <div className="surface surface--soft">
            <p className="eyebrow">本地联调约定</p>
            <h3>默认后端目标</h3>
            <p>
              开发代理默认转发到 <code>http://localhost:8080</code>。如果 Spring Boot 服务运行在其他端口，请在环境变量中添加{' '}
              <code>VITE_API_TARGET</code>。
            </p>
          </div>
        </div>
      </section>

      <section className="grid-three">
        {starterSteps.map((step) => (
          <article className="timeline-card" key={step.title}>
            <div className="timeline-card__title">
              <h4>{step.title}</h4>
            </div>
            <p>{step.description}</p>
          </article>
        ))}
      </section>

      <section className="surface spacer-top">
        <div className="section-header">
          <div>
            <p className="eyebrow">接口覆盖</p>
            <h2>现阶段已经足够支撑第一版产品的五条接口</h2>
            <p>下面这些页面已经按当前后端控制器设计好对应的交互入口。</p>
          </div>
        </div>

        <ul className="route-list">
          {primaryRoutes.map((route) => (
            <li key={route.path}>
              <strong>{route.label}</strong>
              <code>{route.path}</code>
              <p className="hint">{route.description}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
