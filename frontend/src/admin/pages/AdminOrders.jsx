import { useEffect, useState, useCallback } from 'react'
import { Search, ShoppingCart, Eye, X, Loader2, Package } from 'lucide-react'
import {
  getAdminOrders,
  getAdminOrder,
  updateAdminOrderStatus,
  ORDER_STATUSES,
  formatPrice,
  formatDate,
} from '../adminApi'
import Modal from '../components/Modal'
import Pagination from '../components/Pagination'
import { useToast } from '../components/Toast'

function OrderDetailModal({ open, order, onClose }) {
  const toast = useToast()
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState(order?.status || 'pending')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open || !order) return
    let cancelled = false
    const fetchDetail = async () => {
      setLoading(true)
      try {
        const res = await getAdminOrder(order.id)
        if (!cancelled) {
          setDetail(res.data)
          setStatus(res.data.order?.status || 'pending')
        }
      } catch {
        if (!cancelled) setDetail(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchDetail()
    return () => { cancelled = true }
  }, [open, order])

  const handleStatusSave = async () => {
    setSaving(true)
    try {
      const res = await updateAdminOrderStatus(order.id, status)
      toast('success', res.data?.message || 'Order status updated successfully')
      setDetail(prev => ({ ...prev, order: res.data.order || prev.order }))
    } catch (err) {
      toast('error', err.response?.data?.error || 'Unable to update the status')
    } finally {
      setSaving(false)
    }
  }

  const frozen = detail?.order?.status === 'cancelled'

  return (
    <Modal open={open} onClose={onClose} title={`Order #${order?.id ?? ''}`}>
      {loading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-16 bg-gray-100 rounded-xl" />
          <div className="h-32 bg-gray-100 rounded-xl" />
        </div>
      ) : !detail ? (
        <div className="py-8 text-center text-gray-500">
          <p className="font-semibold">Failed to load</p>
          <p className="text-sm text-gray-400 mt-1">Unable to fetch the order details</p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="bg-gray-50/80 rounded-xl p-4 grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-gray-400 font-semibold uppercase">Customer</p>
              <p className="text-sm font-medium text-gray-800 mt-0.5 truncate">
                {detail.customer?.name || 'Deleted customer'}
              </p>
              {detail.customer?.email && (
                <p className="text-xs text-gray-400 truncate">{detail.customer.email}</p>
              )}
            </div>
            <div>
              <p className="text-xs text-gray-400 font-semibold uppercase">Date</p>
              <p className="text-sm font-medium text-gray-800 mt-0.5">{formatDate(detail.order.created_at)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 font-semibold uppercase">Status</p>
              <span className={`inline-block mt-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                (ORDER_STATUSES[detail.order.status] || ORDER_STATUSES.pending).color
              }`}>
                {(ORDER_STATUSES[detail.order.status] || ORDER_STATUSES.pending).label}
              </span>
            </div>
            <div>
              <p className="text-xs text-gray-400 font-semibold uppercase">Total</p>
              <p className="text-lg font-bold text-gray-900 mt-0.5">{formatPrice(detail.order.total_amount)}</p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-gray-900 mb-2">Items</h3>
            <div className="divide-y divide-gray-50 border border-gray-100 rounded-xl overflow-hidden">
              {detail.order.items?.map(item => (
                <div key={item.id} className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${item.product?.color || 'from-gray-100 to-gray-200'} flex items-center justify-center flex-shrink-0`}>
                      <span>{item.product?.emoji || '🛍️'}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{item.product?.name || 'Deleted product'}</p>
                      <p className="text-xs text-gray-400">Qty: {item.quantity}</p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-gray-900">{formatPrice(item.price * item.quantity)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Status update */}
          <div className="pt-1">
            <h3 className="text-sm font-bold text-gray-900 mb-2">Update status</h3>
            {frozen ? (
              <p className="text-sm text-gray-400 bg-gray-50 rounded-xl px-4 py-3">
                This order is cancelled: its status can no longer be changed.
              </p>
            ) : (
              <div className="flex items-center gap-3">
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="flex-1 py-3 px-4 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 bg-gray-50/50 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-400"
                >
                  {Object.entries(ORDER_STATUSES).map(([value, s]) => (
                    <option key={value} value={value}>{s.label}</option>
                  ))}
                </select>
                <button
                  onClick={handleStatusSave}
                  disabled={saving}
                  className="flex items-center space-x-2 bg-gradient-to-r from-primary-600 to-purple-600 text-white px-5 py-3 rounded-xl text-sm font-semibold hover:shadow-lg transition-all disabled:opacity-60"
                >
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  <span>Save</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}

export default function AdminOrders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
  const [selectedOrder, setSelectedOrder] = useState(null)

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const params = { page, limit: 10 }
      if (search.trim()) params.search = search.trim()
      if (statusFilter) params.status = statusFilter
      const res = await getAdminOrders(params)
      setOrders(res.data.items || [])
      setPagination({ total: res.data.total || 0, totalPages: res.data.total_pages || 1 })
    } catch {
      setOrders([])
      setPagination({ total: 0, totalPages: 1 })
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [page, search, statusFilter])

  useEffect(() => {
    const timer = setTimeout(fetchOrders, 250)
    return () => clearTimeout(timer)
  }, [fetchOrders])

  useEffect(() => { setPage(1) }, [search, statusFilter])

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-gray-900">Order management</h1>
        <p className="text-gray-500 mt-1">{pagination.total} order{pagination.total !== 1 ? 's' : ''} in total</p>
      </div>

      {/* Search + filters */}
      <div className="bg-white rounded-2xl border border-gray-100 p-4 mb-6 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer, email or number…"
            className="w-full pl-11 pr-10 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-400 text-sm bg-gray-50/50 transition-all"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="py-3 px-4 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 bg-gray-50/50 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
        >
          <option value="">All statuses</option>
          {Object.entries(ORDER_STATUSES).map(([value, s]) => (
            <option key={value} value={value}>{s.label}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <ShoppingCart size={28} className="text-red-300" />
          </div>
          <p className="text-gray-900 font-bold text-lg">Failed to load</p>
          <p className="text-gray-400 text-sm mt-1">Unable to fetch orders. Please try again later.</p>
          <button
            onClick={fetchOrders}
            className="mt-4 px-4 py-2 rounded-xl bg-primary-50 text-primary-600 text-sm font-semibold hover:bg-primary-100"
          >
            Retry
          </button>
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Package size={28} className="text-gray-300" />
          </div>
          <p className="text-gray-900 font-bold text-lg">No orders found</p>
          <p className="text-gray-400 text-sm mt-1">Try a different search or status filter</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden animate-fade-in">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/50">
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Order</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Customer</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Total</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {orders.map(order => {
                  const status = ORDER_STATUSES[order.status] || ORDER_STATUSES.pending
                  return (
                    <tr key={order.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-5 py-4 text-sm font-semibold text-gray-900">#{order.id}</td>
                      <td className="px-5 py-4">
                        <p className="text-sm font-medium text-gray-800 truncate max-w-[180px]">
                          {order.user?.name || `User #${order.user_id}`}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-500">{formatDate(order.created_at)}</td>
                      <td className="px-5 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${status.color}`}>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-sm font-bold text-gray-900">{formatPrice(order.total_amount)}</td>
                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="p-2 rounded-lg text-gray-500 hover:text-primary-600 hover:bg-primary-50 transition-all"
                          title="View details"
                        >
                          <Eye size={16} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="px-5 pb-4">
            <Pagination page={page} totalPages={pagination.totalPages} onPageChange={setPage} />
          </div>
        </div>
      )}

      <OrderDetailModal
        open={!!selectedOrder}
        order={selectedOrder}
        onClose={() => { setSelectedOrder(null); fetchOrders() }}
      />
    </div>
  )
}
