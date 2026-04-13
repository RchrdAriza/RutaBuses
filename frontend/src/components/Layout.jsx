import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Bus, LogOut, Users, Map, LayoutDashboard } from 'lucide-react'

export default function Layout({ children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Navbar */}
      <nav className="bg-primary-700 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2 font-bold text-xl hover:text-primary-100">
              <Bus size={28} />
              RutaBuses
            </Link>

            {/* Nav links */}
            <div className="flex items-center gap-6">
              {user?.role === 'admin' && (
                <>
                  <Link to="/admin" className="flex items-center gap-1.5 hover:text-primary-200 text-sm font-medium">
                    <LayoutDashboard size={16} /> Dashboard
                  </Link>
                  <Link to="/admin/users" className="flex items-center gap-1.5 hover:text-primary-200 text-sm font-medium">
                    <Users size={16} /> Conductores
                  </Link>
                </>
              )}
              {user?.role === 'driver' && (
                <Link to="/driver" className="flex items-center gap-1.5 hover:text-primary-200 text-sm font-medium">
                  <Map size={16} /> Mis Rutas
                </Link>
              )}
            </div>

            {/* User info + logout */}
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-semibold">{user?.full_name}</p>
                <p className="text-xs text-primary-200 capitalize">{user?.role}</p>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 bg-primary-800 hover:bg-primary-900 px-3 py-2 rounded-lg text-sm transition"
              >
                <LogOut size={16} /> Salir
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Page content */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>
    </div>
  )
}
