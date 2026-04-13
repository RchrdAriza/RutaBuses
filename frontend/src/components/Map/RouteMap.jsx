/**
 * Mapa interactivo con Leaflet + OpenStreetMap.
 * Dibuja:
 *  - Marcador especial en el punto de origen (verde).
 *  - Marcadores numerados para cada parada.
 *  - Polyline(s) de la ruta optimizada (una por vehículo, colores distintos).
 */
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useEffect } from 'react'

// Colores para cada vehículo/bus
const VEHICLE_COLORS = ['#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', '#0891b2']

// Icono para el punto de origen
const originIcon = L.divIcon({
  html: `<div style="
    background:#16a34a;color:white;border-radius:50%;
    width:36px;height:36px;display:flex;align-items:center;justify-content:center;
    font-size:18px;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);
  ">🚌</div>`,
  className: '',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
})

// Fábrica de iconos numerados para paradas
function stopIcon(order, vehicleColor) {
  return L.divIcon({
    html: `<div style="
      background:${vehicleColor};color:white;border-radius:50%;
      width:28px;height:28px;display:flex;align-items:center;justify-content:center;
      font-size:11px;font-weight:bold;border:2px solid white;
      box-shadow:0 2px 6px rgba(0,0,0,0.25);
    ">${order + 1}</div>`,
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

// Ajusta el viewport al contenido del mapa
function FitBounds({ bounds }) {
  const map = useMap()
  useEffect(() => {
    if (bounds && bounds.length > 0) {
      map.fitBounds(bounds, { padding: [40, 40] })
    }
  }, [bounds, map])
  return null
}

export default function RouteMap({ route }) {
  if (!route) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-100 rounded-lg text-gray-400 text-sm">
        Selecciona una ruta para visualizarla
      </div>
    )
  }

  const stops = route.optimized_stops || []
  const polylinesByVehicle = route.route_polyline || {}

  // Calcular bounds para fitBounds
  const allPoints = [
    [route.origin_lat, route.origin_lng],
    ...stops.map(s => [s.lat, s.lng]),
  ]

  const center = allPoints.length > 0
    ? [route.origin_lat, route.origin_lng]
    : [4.7110, -74.0721] // Bogotá como fallback

  return (
    <MapContainer center={center} zoom={12} style={{ height: '100%', width: '100%' }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Ajustar mapa a los puntos */}
      <FitBounds bounds={allPoints} />

      {/* Marcador de origen */}
      <Marker position={[route.origin_lat, route.origin_lng]} icon={originIcon}>
        <Popup>
          <strong>{route.origin_name}</strong>
          <br />
          <span className="text-gray-500 text-xs">Punto de partida</span>
        </Popup>
      </Marker>

      {/* Polylines por vehículo */}
      {Object.entries(polylinesByVehicle).map(([vehicleId, polyline]) => (
        polyline && polyline.length > 1 && (
          <Polyline
            key={vehicleId}
            positions={polyline}
            pathOptions={{
              color: VEHICLE_COLORS[parseInt(vehicleId) % VEHICLE_COLORS.length],
              weight: 4,
              opacity: 0.8,
            }}
          />
        )
      ))}

      {/* Marcadores de paradas */}
      {stops.map((stop, idx) => {
        const color = VEHICLE_COLORS[stop.vehicle_index % VEHICLE_COLORS.length]
        return (
          <Marker
            key={idx}
            position={[stop.lat, stop.lng]}
            icon={stopIcon(stop.order, color)}
          >
            <Popup>
              <div>
                <strong className="text-sm">Parada #{stop.order + 1}</strong>
                {stop.passenger_name && (
                  <p className="text-gray-700 text-xs mt-0.5">{stop.passenger_name}</p>
                )}
                <p className="text-gray-400 text-xs mt-1">
                  Bus {stop.vehicle_index + 1} — ({stop.lat.toFixed(5)}, {stop.lng.toFixed(5)})
                </p>
              </div>
            </Popup>
          </Marker>
        )
      })}
    </MapContainer>
  )
}
