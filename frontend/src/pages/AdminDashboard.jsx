import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Map, Trash2, UserCheck, ChevronRight, Bus } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../services/api'
import CSVUpload from '../components/Upload/CSVUpload'

export default function AdminDashboard() {
  const [routes, setRoutes] = useState([])
  const [showUpload, setShowUpload] = useState(false)
  const [drivers, setDrivers] = useState([])
  const [assigning, setAssigning] = useState(null) // route being assigned
  const navigate = useNavigate()

  useEffect(() => {
    loadRoutes()
    loadDrivers()
  }, [])

  const loadRoutes = async () => {
    try {
      const res = await api.get('/routes/')
      setRoutes(res.data)
    } catch {
      toast.error('Error al cargar rutas')
    }
  }

  const loadDrivers = async () => {
    try {
      const res = await api.get('/users/')
      setDrivers(res.data.filter(u => u.role === 'driver'))
    } catch {}
  }

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar esta ruta?')) return
    try {
      await api.delete(`/routes/${id}`)
      setRoutes(prev => prev.filter(r => r.id !== id))
      toast.success('Ruta eliminada')
    } catch {
      toast.error('Error al eliminar')
    }
  }

  const handleAssign = async (routeId, driverId) => {
    try {
      await api.post(`/routes/${routeId}/assign`, { driver_id: parseInt(driverId) })
      toast.success('Conductor asignado')
      setAssigning(null)
      loadRoutes()
    } catch {
      toast.error('Error al asignar conductor')
    }
  }

  const handleRouteCreated = (route) => {
    setRoutes(prev => [route, ...prev])
    setShowUpload(false)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Panel de Administración</h1>
          <p className="text-gray-500 text-sm mt-0.5">Gestiona y optimiza las rutas de transporte</p>
        </div>
        <button
          onClick={() => setShowUpload(!showUpload)}
          className="flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition"
        >
          <Plus size={16} /> Nueva Ruta
        </button>
      </div>

      {/* Upload form */}
      {showUpload && (
        <CSVUpload onRouteCreated={handleRouteCreated} />
      )}

      {/* Routes list */}
      <div>
        <h2 className="text-base font-semibold text-gray-700 mb-3">
          Rutas generadas ({routes.length})
        </h2>

        {routes.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <Bus size={40} className="mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500 text-sm">No hay rutas aún. Sube un CSV para comenzar.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {routes.map(route => (
              <div key={route.id} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex items-center gap-4">
                {/* Icon */}
                <div className="w-10 h-10 bg-primary-50 rounded-xl flex items-center justify-center shrink-0">
                  <Bus size={20} className="text-primary-600" />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-800 truncate">{route.name}</p>
                  <div className="flex gap-3 text-xs text-gray-500 mt-0.5 flex-wrap">
                    <span>{route.optimized_stops?.length ?? 0} paradas</span>
                    {route.total_distance_km && <span>{route.total_distance_km} km</span>}
                    {route.total_duration_min && <span>{route.total_duration_min} min</span>}
                    <span>{route.vehicle_count} bus(es)</span>
                    {route.driver && (
                      <span className="text-green-600 font-medium flex items-center gap-1">
                        <UserCheck size={10} /> {route.driver.full_name}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {/* Assign driver */}
                  {assigning === route.id ? (
                    <select
                      autoFocus
                      defaultValue=""
                      onChange={e => e.target.value && handleAssign(route.id, e.target.value)}
                      onBlur={() => setAssigning(null)}
                      className="border border-gray-300 rounded-lg px-2 py-1.5 text-xs focus:ring-2 focus:ring-primary-500 outline-none"
                    >
                      <option value="">— Seleccionar conductor —</option>
                      {drivers.map(d => (
                        <option key={d.id} value={d.id}>{d.full_name}</option>
                      ))}
                    </select>
                  ) : (
                    <button
                      onClick={() => setAssigning(route.id)}
                      title="Asignar conductor"
                      className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition"
                    >
                      <UserCheck size={16} />
                    </button>
                  )}

                  <button
                    onClick={() => navigate(`/admin/routes/${route.id}`)}
                    className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition"
                    title="Ver ruta"
                  >
                    <Map size={16} />
                  </button>

                  <button
                    onClick={() => handleDelete(route.id)}
                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"
                    title="Eliminar"
                  >
                    <Trash2 size={16} />
                  </button>

                  <button
                    onClick={() => navigate(`/admin/routes/${route.id}`)}
                    className="p-2 text-gray-300 hover:text-gray-500"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
