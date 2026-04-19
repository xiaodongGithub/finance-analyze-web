import { NavLink, Outlet } from 'react-router-dom'

const navItems = [
  { to: '/', label: '概览', end: true },
  { to: '/imports/new', label: '发起导入' },
  { to: '/imports/status', label: '导入状态' },
  { to: '/companies', label: '公司工作台' },
]

export function AppShell() {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#app-main">
        跳到主要内容
      </a>
      <header className="app-header">
        <div className="app-header__inner">
          <div className="brand">
            <span className="brand__eyebrow">Finance Analyze</span>
            <strong className="brand__title">财务分析前端工作台</strong>
            <span className="brand__subtitle">
              直接对接现有 Spring Boot 后端能力，先把导入、状态、分析和对比主路径跑通。
            </span>
          </div>

          <nav className="nav" aria-label="主导航">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                end={item.end}
                to={item.to}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="app-main" id="app-main" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="app-footer">
        默认开发代理指向 <code>http://localhost:8080</code>。如果后端运行在其他地址，请通过{' '}
        <code>VITE_API_TARGET</code> 覆盖。
      </footer>
    </div>
  )
}
