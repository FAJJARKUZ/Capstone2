import { useEffect, useState } from 'react'
import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { DashboardLayout } from './components/layout/DashboardLayout'
import { LoginPage } from './pages/auth/LoginPage'
import { RegisterPage } from './pages/auth/RegisterPage'
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage'
import { DashboardPage } from './pages/dashboard/DashboardPage'
import { InventoryPage } from './pages/inventory/InventoryPage'
import { TrackingPage } from './pages/tracking/TrackingPage'
import { AssetDeploymentPage } from './pages/deployment/AssetDeploymentPage'
import { DeploymentDetailsPage } from './pages/deployment/DeploymentDetailsPage'
import { DocumentsPage } from './pages/clearances/ClearancesPage'
import { StocksPage } from './pages/stocks/StocksPage'
import { ReportsPage } from './pages/reports/ReportsPage'
import { OrdersPage } from './pages/orders/OrdersPage'
import { BookstorePage } from './pages/shop/ShopPage'
import { ApprovalPage } from './pages/approval/ApprovalPage'
import { StatusPage } from './pages/status/StatusPage'
import { ROLES } from './config/roles'

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('React Error Boundary caught an error:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '20px', color: 'red', background: 'white' }}>
          <h1>Application Error</h1>
          <p>Something went wrong. Check the console for details.</p>
          <pre>{this.state.error?.toString()}</pre>
          <button onClick={() => window.location.reload()}>Reload Page</button>
        </div>
      )
    }

    return this.props.children
  }
}

function RedirectIfAuth({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-white">Loading...</div>
  if (user) return <Navigate to="/dashboard" replace />
  return children
}

function App() {
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light')

  useEffect(() => {
    const isDark = theme === 'dark'
    document.documentElement.classList.toggle('dark', isDark)
    if (isDark) {
      document.body.classList.add('dark')
    } else {
      document.body.classList.remove('dark')
    }
    localStorage.setItem('theme', theme)
  }, [theme])

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route
              path="/login"
              element={
                <RedirectIfAuth>
                  <LoginPage />
                </RedirectIfAuth>
              }
            />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route
              element={
                <ProtectedRoute>
                  <DashboardLayout theme={theme} toggleTheme={toggleTheme} />
                </ProtectedRoute>
              }
            >
              <Route path="dashboard" element={<ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.ACCOUNTING, ROLES.BOOKSTORE]}><DashboardPage /></ProtectedRoute>} />
              <Route path="inventory" element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]}><InventoryPage /></ProtectedRoute>} />
              <Route path="inventory/department/:dept" element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]}><InventoryPage /></ProtectedRoute>} />
              <Route path="tracking" element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]}><TrackingPage /></ProtectedRoute>} />
              <Route path="asset-deployment" element={<ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.ACCOUNTING, ROLES.BOOKSTORE]}><AssetDeploymentPage /></ProtectedRoute>} />
              <Route path="asset-deployment/:id" element={<ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.ACCOUNTING, ROLES.BOOKSTORE]}><DeploymentDetailsPage /></ProtectedRoute>} />
              <Route path="clearances" element={<ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.ACCOUNTING, ROLES.BOOKSTORE]}><DocumentsPage /></ProtectedRoute>} />
              <Route path="stocks" element={<ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.BOOKSTORE]}><StocksPage /></ProtectedRoute>} />
              <Route path="reports" element={<ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.ACCOUNTING]}><ReportsPage /></ProtectedRoute>} />
              <Route path="approval" element={<ProtectedRoute allowedRoles={[ROLES.ACCOUNTING, ROLES.BOOKSTORE]}><ApprovalPage /></ProtectedRoute>} />
              <Route path="status" element={<ProtectedRoute allowedRoles={[ROLES.ACCOUNTING]}><StatusPage /></ProtectedRoute>} />
              <Route path="orders" element={<ProtectedRoute allowedRoles={[ROLES.BOOKSTORE]}><OrdersPage /></ProtectedRoute>} />
              <Route path="shop" element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]}><BookstorePage /></ProtectedRoute>} />
            </Route>
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}

export default App
