import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Navigation } from 'lucide-react'
import api from '../services/api'
import RouteMap from '../components/Map/RouteMap'
import StopsList from '../components/Routes/StopsList'
import { useAuth } from '../context/AuthContext'

export default function RouteDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [route, setRoute] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get(`/routes/${id}`)
      .then(res => setRoute(res.data))
      .catch(err => setError(err.response?.data?.detail || 'Error al cargar la ruta'))
      .finally(() => setLoading(false))
  }, [id])

  const backUrl = user?.role === 'admin' ? '/admin' : '/driver'

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full spinner" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-20">
        <p className="text-red-500 mb-4">{error}</p>
        <button onClick={() => navigate(backUrl)} className="text-primary-600 hover:underline text-sm">
          Volver
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Breadcrumb */}
      <button
        onClick={() => navigate(backUrl)}
        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition"
      >
        <ArrowLeft size={16} /> Volver
      </button>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">{route?.name}</h1>
          <p className="text-sm text-gray-500 flex items-center gap-1.5 mt-0.5">
            <Navigation size={13} />
            {route?.total_distance_km} km · {route?.total_duration_min} min · {route?.vehicle_count} bus(es)
          </p>
        </div>
        {route?.driver && (
          <div className="text-right text-sm">
            <p className="text-gray-500">Conductor asignado</p>
            <p className="font-semibold text-gray-800">{route.driver.full_name}</p>
          </div>
        )}
      </div>

      {/* Mapa + Lista lado a lado */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Mapa (2/3) */}
        <div className="lg:col-span-2 h-[500px] rounded-xl overflow-hidden border border-gray-200 shadow-sm">
          <RouteMap route={route} />
        </div>

        {/* Lista de paradas (1/3) */}
        <div className="lg:col-span-1">
          <StopsList route={route} />
        </div>
      </div>
    </div>
  )
}
