import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import LoginPage from './pages/LoginPage'
import AdminDashboard from './pages/AdminDashboard'
import DriverDashboard from './pages/DriverDashboard'
import RouteDetailPage from './pages/RouteDetailPage'
import UsersPage from './pages/UsersPage'
import Layout from './components/Layout'

function ProtectedRoute({ children, requiredRole }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="flex items-center justify-center h-screen">Cargando...</div>
  if (!user) return <Navigate to="/login" replace />
  if (requiredRole && user.role !== requiredRole) return <Navigate to="/" replace />
  return children
}

function HomeRedirect() {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return user.role === 'admin'
    ? <Navigate to="/admin" replace />
    : <Navigate to="/driver" replace />
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<HomeRedirect />} />

        {/* Admin routes */}
        <Route path="/admin" element={
          <ProtectedRoute requiredRole="admin">
            <Layout><AdminDashboard /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/admin/users" element={
          <ProtectedRoute requiredRole="admin">
            <Layout><UsersPage /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/admin/routes/:id" element={
          <ProtectedRoute requiredRole="admin">
            <Layout><RouteDetailPage /></Layout>
          </ProtectedRoute>
        } />

        {/* Driver routes */}
        <Route path="/driver" element={
          <ProtectedRoute requiredRole="driver">
            <Layout><DriverDashboard /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/driver/routes/:id" element={
          <ProtectedRoute requiredRole="driver">
            <Layout><RouteDetailPage /></Layout>
          </ProtectedRoute>
        } />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}
