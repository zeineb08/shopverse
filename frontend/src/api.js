import axios from 'axios'

export const API_URL = import.meta.env.VITE_API_URL || ''

// Shared axios instance: attaches the JWT token to every request.
export const api = axios.create({ baseURL: API_URL })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})
