import { MapPin, User, Bus, Navigation } from 'lucide-react'

const VEHICLE_COLORS = [
  'bg-blue-100 text-blue-700 border-blue-200',
  'bg-red-100 text-red-700 border-red-200',
  'bg-green-100 text-green-700 border-green-200',
  'bg-amber-100 text-amber-700 border-amber-200',
  'bg-purple-100 text-purple-700 border-purple-200',
]

export default function StopsList({ route }) {
  if (!route) return null

  const stops = route.optimized_stops || []
  const totalStops = stops.length

  // Agrupar por vehículo para mostrar separadores
  const byVehicle = stops.reduce((acc, stop) => {
    const key = stop.vehicle_index
    if (!acc[key]) acc[key] = []
    acc[key].push(stop)
    return acc
  }, {})

  const openInMaps = (lat, lng) => {
    window.open(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`, '_blank')
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Header con métricas */}
      <div className="bg-primary-50 border-b border-primary-100 px-4 py-3">
        <h3 className="font-semibold text-gray-800 text-sm">{route.name}</h3>
        <div className="flex gap-4 mt-1 text-xs text-gray-600">
          <span className="flex items-center gap-1">
            <MapPin size={12} className="text-primary-500" />
            {totalStops} paradas
          </span>
          {route.total_distance_km && (
            <span className="flex items-center gap-1">
              <Navigation size={12} className="text-primary-500" />
              {route.total_distance_km} km
            </span>
          )}
          {route.total_duration_min && (
            <span className="flex items-center gap-1">
              ⏱ {route.total_duration_min} min
            </span>
          )}
          <span className="flex items-center gap-1">
            <Bus size={12} className="text-primary-500" />
            {route.vehicle_count} bus(es)
          </span>
        </div>
      </div>

      {/* Punto de partida */}
      <div className="flex items-center gap-3 px-4 py-3 bg-green-50 border-b border-green-100">
        <div className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center text-white text-sm shrink-0">
          🚌
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-800">{route.origin_name}</p>
          <p className="text-xs text-gray-500">{route.origin_lat.toFixed(5)}, {route.origin_lng.toFixed(5)}</p>
        </div>
        <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">Inicio</span>
      </div>

      {/* Paradas agrupadas por vehículo */}
      <div className="max-h-96 overflow-y-auto divide-y divide-gray-100">
        {Object.entries(byVehicle).map(([vehicleId, vehicleStops]) => (
          <div key={vehicleId}>
            {route.vehicle_count > 1 && (
              <div className={`px-4 py-2 text-xs font-semibold border-b ${VEHICLE_COLORS[vehicleId % VEHICLE_COLORS.length]}`}>
                <Bus size={12} className="inline mr-1" />
                Bus {parseInt(vehicleId) + 1} — {vehicleStops.length} paradas
              </div>
            )}
            {vehicleStops.map((stop, idx) => (
              <div key={idx} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition">
                {/* Número */}
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0`}
                  style={{ background: ['#2563eb','#dc2626','#16a34a','#d97706','#7c3aed'][vehicleId % 5] }}
                >
                  {stop.order + 1}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  {stop.passenger_name ? (
                    <p className="text-sm font-medium text-gray-800 flex items-center gap-1">
                      <User size={12} className="text-gray-400" />
                      {stop.passenger_name}
                    </p>
                  ) : (
                    <p className="text-sm text-gray-500">Pasajero sin nombre</p>
                  )}
                  <p className="text-xs text-gray-400">{stop.lat.toFixed(5)}, {stop.lng.toFixed(5)}</p>
                </div>

                {/* Abrir en Maps */}
                <button
                  onClick={() => openInMaps(stop.lat, stop.lng)}
                  className="text-gray-400 hover:text-primary-600 transition p-1 rounded"
                  title="Abrir en Google Maps"
                >
                  <Navigation size={14} />
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
