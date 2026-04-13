import { useState, useRef } from 'react'
import { Upload, FileText, X, Settings, Bus } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../services/api'

const defaultOrigin = { lat: '', lng: '', name: 'Punto de partida' }

export default function CSVUpload({ onRouteCreated }) {
  const [file, setFile] = useState(null)
  const [origin, setOrigin] = useState(defaultOrigin)
  const [config, setConfig] = useState({
    route_name: '',
    num_vehicles: 1,
    optimize_for: 'distance',
    use_osrm: true,
    time_limit_seconds: 30,
  })
  const [loading, setLoading] = useState(false)
  const [preview, setPreview] = useState([])
  const inputRef = useRef()

  const handleFile = (f) => {
    if (!f?.name.endsWith('.csv')) {
      toast.error('Solo se aceptan archivos .csv')
      return
    }
    setFile(f)
    // Preview rápido con PapaParse-like (sin dependencia extra)
    const reader = new FileReader()
    reader.onload = (e) => {
      const lines = e.target.result.split('\n').slice(0, 6)
      setPreview(lines.filter(Boolean))
    }
    reader.readAsText(f)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    handleFile(e.dataTransfer.files[0])
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!file) return toast.error('Selecciona un archivo CSV.')
    if (!origin.lat || !origin.lng) return toast.error('Ingresa las coordenadas de origen.')

    const lat = parseFloat(origin.lat)
    const lng = parseFloat(origin.lng)
    if (isNaN(lat) || isNaN(lng)) return toast.error('Coordenadas inválidas.')

    setLoading(true)
    const formData = new FormData()
    formData.append('file', file)
    formData.append('origin_lat', lat)
    formData.append('origin_lng', lng)
    formData.append('origin_name', origin.name)
    formData.append('route_name', config.route_name || file.name.replace('.csv', ''))
    formData.append('num_vehicles', config.num_vehicles)
    formData.append('optimize_for', config.optimize_for)
    formData.append('use_osrm', config.use_osrm)
    formData.append('time_limit_seconds', config.time_limit_seconds)

    try {
      const res = await api.post('/optimize/upload', formData)
      toast.success(`Ruta "${res.data.name}" optimizada con éxito.`)
      onRouteCreated?.(res.data)
      setFile(null)
      setPreview([])
      setOrigin(defaultOrigin)
    } catch (err) {
      const detail = err.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : 'Error al optimizar la ruta.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-5">
      <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
        <Upload size={20} className="text-primary-600" />
        Nueva Ruta — Subir CSV
      </h2>

      {/* Drop zone */}
      <div
        onDragOver={e => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => inputRef.current.click()}
        className="border-2 border-dashed border-gray-300 hover:border-primary-400 rounded-lg p-6 text-center cursor-pointer transition group"
      >
        <input ref={inputRef} type="file" accept=".csv" className="hidden" onChange={e => handleFile(e.target.files[0])} />
        {file ? (
          <div className="flex items-center justify-center gap-3">
            <FileText size={20} className="text-primary-600" />
            <span className="font-medium text-gray-800">{file.name}</span>
            <button type="button" onClick={e => { e.stopPropagation(); setFile(null); setPreview([]) }}>
              <X size={16} className="text-gray-400 hover:text-red-500" />
            </button>
          </div>
        ) : (
          <div>
            <Upload size={32} className="mx-auto text-gray-300 group-hover:text-primary-400 mb-2 transition" />
            <p className="text-sm text-gray-500">Arrastra tu CSV aquí o <span className="text-primary-600 font-medium">selecciona el archivo</span></p>
            <p className="text-xs text-gray-400 mt-1">Columnas: latitud, longitud, nombre_pasajero (opcional)</p>
          </div>
        )}
      </div>

      {/* Preview CSV */}
      {preview.length > 0 && (
        <div className="bg-gray-50 rounded-lg p-3 font-mono text-xs text-gray-600 overflow-x-auto">
          {preview.map((line, i) => (
            <div key={i} className={i === 0 ? 'font-bold text-gray-800' : ''}>{line}</div>
          ))}
          {preview.length >= 6 && <div className="text-gray-400 mt-1">...</div>}
        </div>
      )}

      {/* Origen */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Punto de partida</h3>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Nombre</label>
            <input type="text" value={origin.name} onChange={e => setOrigin(p => ({...p, name: e.target.value}))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Latitud *</label>
            <input type="number" step="any" placeholder="4.7110" value={origin.lat}
              onChange={e => setOrigin(p => ({...p, lat: e.target.value}))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none" required />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Longitud *</label>
            <input type="number" step="any" placeholder="-74.0721" value={origin.lng}
              onChange={e => setOrigin(p => ({...p, lng: e.target.value}))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none" required />
          </div>
        </div>
      </div>

      {/* Config */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
          <Settings size={14} /> Configuración de optimización
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Nombre de la ruta</label>
            <input type="text" placeholder="Ruta mañana norte" value={config.route_name}
              onChange={e => setConfig(p => ({...p, route_name: e.target.value}))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1 flex items-center gap-1">
              <Bus size={12} /> Número de buses
            </label>
            <input type="number" min="1" max="20" value={config.num_vehicles}
              onChange={e => setConfig(p => ({...p, num_vehicles: parseInt(e.target.value)}))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Optimizar por</label>
            <select value={config.optimize_for} onChange={e => setConfig(p => ({...p, optimize_for: e.target.value}))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none">
              <option value="distance">Distancia mínima</option>
              <option value="time">Tiempo mínimo</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Tiempo límite solver (s)</label>
            <input type="number" min="5" max="120" value={config.time_limit_seconds}
              onChange={e => setConfig(p => ({...p, time_limit_seconds: parseInt(e.target.value)}))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none" />
          </div>
          <div className="col-span-2 flex items-center gap-2">
            <input type="checkbox" id="use_osrm" checked={config.use_osrm}
              onChange={e => setConfig(p => ({...p, use_osrm: e.target.checked}))}
              className="w-4 h-4 text-primary-600 rounded" />
            <label htmlFor="use_osrm" className="text-sm text-gray-700">
              Usar OSRM (distancias reales de carretera — recomendado)
            </label>
          </div>
        </div>
      </div>

      <button type="submit" disabled={loading || !file}
        className="w-full bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg transition flex items-center justify-center gap-2">
        {loading ? (
          <>
            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full spinner" />
            Calculando ruta con OR-Tools...
          </>
        ) : 'Optimizar Ruta'}
      </button>
    </form>
  )
}
