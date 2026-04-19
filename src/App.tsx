import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { AnalysisPage } from './pages/AnalysisPage'
import { CompanyWorkspacePage } from './pages/CompanyWorkspacePage'
import { ComparisonPage } from './pages/ComparisonPage'
import { HomePage } from './pages/HomePage'
import { ImportPage } from './pages/ImportPage'
import { ImportStatusPage } from './pages/ImportStatusPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="imports">
            <Route path="new" element={<ImportPage />} />
            <Route path="status" element={<ImportStatusPage />} />
            <Route path=":importId" element={<ImportStatusPage />} />
          </Route>
          <Route path="companies">
            <Route index element={<CompanyWorkspacePage />} />
            <Route path=":companyId" element={<CompanyWorkspacePage />} />
            <Route path=":companyId/analysis/:periodId" element={<AnalysisPage />} />
            <Route path=":companyId/analysis/compare" element={<ComparisonPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
