import { api } from '../api'
import { broadcastProductChange } from '../lib/productSync'

// ── Dashboard ──
export const getAdminStats = () => api.get('/api/admin/stats')

// ── Products ──
export const getAdminProducts = (params) => api.get('/api/admin/products', { params })

// Each mutation notifies other tabs in the same browser immediately, in
// addition to the SSE event published by the backend for every client.
export const createAdminProduct = async (payload) => {
  const response = await api.post('/api/admin/products', payload)
  broadcastProductChange('created', response.data?.id)
  return response
}

export const updateAdminProduct = async (id, payload) => {
  const response = await api.put(`/api/admin/products/${id}`, payload)
  broadcastProductChange('updated', id)
  return response
}

export const deleteAdminProduct = async (id) => {
  const response = await api.delete(`/api/admin/products/${id}`)
  broadcastProductChange('deleted', id)
  return response
}

// ── Customers ──
export const getAdminCustomers = (params) => api.get('/api/admin/customers', { params })
export const getAdminCustomer = (id) => api.get(`/api/admin/customers/${id}`)
export const updateAdminCustomer = (id, payload) => api.put(`/api/admin/customers/${id}`, payload)
export const setAdminCustomerActive = (id, isActive) =>
  api.put(`/api/admin/customers/${id}/active`, { is_active: isActive })

// ── Orders ──
export const getAdminOrders = (params) => api.get('/api/admin/orders', { params })
export const getAdminOrder = (id) => api.get(`/api/admin/orders/${id}`)
export const updateAdminOrderStatus = (id, status) =>
  api.put(`/api/admin/orders/${id}/status`, { status })

// ── Shared constants ──
export const PRODUCT_CATEGORIES = [
  'Electronics',
  'Clothing',
  'Accessories',
  'Food & Drinks',
  'Sports',
  'Home & Living',
]

export const ORDER_STATUSES = {
  pending: { label: 'Pending', color: 'bg-amber-50 text-amber-600 border-amber-200' },
  confirmed: { label: 'Confirmed', color: 'bg-green-50 text-green-600 border-green-200' },
  shipped: { label: 'Shipped', color: 'bg-blue-50 text-blue-600 border-blue-200' },
  delivered: { label: 'Delivered', color: 'bg-primary-50 text-primary-600 border-primary-200' },
  cancelled: { label: 'Cancelled', color: 'bg-red-50 text-red-600 border-red-200' },
}

export const formatPrice = (value) =>
  `$${Number(value || 0).toFixed(2)}`

export const formatDate = (value) =>
  new Date(value).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
