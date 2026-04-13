import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Map, Navigation, Bus, ChevronRight } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'

export default function DriverDashboard() {
  const [routes, setRoutes] = useState([])
  const [loading, setLoading] = useState(true)
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    api.get('/routes/')
      .then(res => setRoutes(res.data))
      .catch(() => toast.error('Error al cargar tus rutas'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full spinner" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Mis Rutas</h1>
        <p className="text-gray-500 text-sm mt-0.5">
          Hola, {user?.full_name}. Aquí están tus rutas asignadas.
        </p>
      </div>

      {routes.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-16 text-center">
          <Bus size={48} className="mx-auto text-gray-200 mb-4" />
          <p className="text-gray-500 font-medium">No tienes rutas asignadas aún</p>
          <p className="text-gray-400 text-sm mt-1">El administrador te asignará una ruta pronto.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {routes.map(route => (
            <button
              key={route.id}
              onClick={() => navigate(`/driver/routes/${route.id}`)}
              className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 text-left hover:border-primary-300 hover:shadow-md transition group"
            >
              <div className="flex items-start justify-between">
                <div className="w-10 h-10 bg-primary-50 rounded-xl flex items-center justify-center shrink-0 group-hover:bg-primary-100 transition">
                  <Map size={20} className="text-primary-600" />
                </div>
                <ChevronRight size={16} className="text-gray-300 group-hover:text-primary-500 transition" />
              </div>

              <h3 className="font-semibold text-gray-800 mt-3 text-base">{route.name}</h3>

              <div className="flex gap-3 mt-2 text-xs text-gray-500 flex-wrap">
                <span className="flex items-center gap-1">
                  📍 {route.optimized_stops?.length ?? 0} paradas
                </span>
                {route.total_distance_km && (
                  <span className="flex items-center gap-1">
                    <Navigation size={11} /> {route.total_distance_km} km
                  </span>
                )}
                {route.total_duration_min && (
                  <span>⏱ {route.total_duration_min} min</span>
                )}
              </div>

              <div className="mt-3 pt-3 border-t border-gray-100">
                <span className="text-xs bg-primary-50 text-primary-700 px-2 py-1 rounded-full font-medium">
                  Ver ruta en mapa
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
