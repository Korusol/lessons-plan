import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { isConfigured } from './lib/supabase'
import Layout from './components/Layout'
import AuthPage from './pages/AuthPage'
import PlansPage from './pages/PlansPage'
import PlanEditorPage from './pages/PlanEditorPage'
import CategoriesPage from './pages/CategoriesPage'
import StatsPage from './pages/StatsPage'
import SetupPage from './pages/SetupPage'

function Protected({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="page-loading">Загрузка…</div>
  if (!user) return <Navigate to="/login" replace />
  return children
}

export default function App() {
  if (!isConfigured) {
    return <SetupPage />
  }

  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        <Route path="/" element={<PlansPage />} />
        <Route path="/plan/:id" element={<PlanEditorPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/stats" element={<StatsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
