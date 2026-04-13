import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 60000, // OR-Tools puede tardar hasta 30s
})

// Interceptor: agrega token JWT en cada request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Interceptor: manejo global de errores de autenticación
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api
