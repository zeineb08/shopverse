import { useEffect, useState, useContext } from 'react'
import { Link } from 'react-router-dom'
import { Package, Users, ShoppingCart, TrendingUp, Box, AlertTriangle } from 'lucide-react'
import { AppContext } from '../../App'
import { getAdminStats, ORDER_STATUSES, formatPrice, formatDate } from '../adminApi'
import { useToast } from '../components/Toast'

const STATS_CARDS = [
  { key: 'total_products', label: 'Products', icon: Package, color: 'from-primary-500 to-purple-600' },
  { key: 'total_users', label: 'Customers', icon: Users, color: 'from-blue-500 to-cyan-500' },
  { key: 'total_orders', label: 'Orders', icon: ShoppingCart, color: 'from-green-500 to-emerald-600' },
  { key: 'total_revenue', label: 'Revenue', icon: TrendingUp, color: 'from-amber-500 to-orange-600', price: true },
]

export default function AdminDashboard() {
  const { api } = useContext(AppContext)
  const toast = useToast()
  const [stats, setStats] = useState(null)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const fetchAll = async () => {
      try {
        const [statsRes, ordersRes] = await Promise.all([
          getAdminStats(),
          api.get('/api/admin/orders', { params: { limit: 5 } }),
        ])
        if (!cancelled) {
          setStats(statsRes.data)
          setOrders(ordersRes.data.items || [])
        }
      } catch {
        if (!cancelled) toast('error', 'Unable to load statistics')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchAll()
    return () => { cancelled = true }
  }, [api, toast])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-gray-100 p-6 animate-pulse">
              <div className="h-10 w-10 bg-gray-200 rounded-xl mb-4" />
              <div className="h-3 bg-gray-200 rounded w-1/2 mb-2" />
              <div className="h-6 bg-gray-200 rounded w-1/3" />
            </div>
          ))}
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-6 animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-4" />
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-10 bg-gray-100 rounded-xl mb-2" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 mt-1">Overview of your ShopVerse store</p>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        {STATS_CARDS.map(card => (
          <div key={card.key} className="bg-white rounded-2xl border border-gray-100 p-6 card-hover">
            <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${card.color} flex items-center justify-center shadow-lg mb-4`}>
              <card.icon size={20} className="text-white" />
            </div>
            <p className="text-sm text-gray-500 font-medium">{card.label}</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">
              {card.price ? formatPrice(stats?.[card.key]) : (stats?.[card.key] ?? '—')}
            </p>
          </div>
        ))}
      </div>

      {/* Alerts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-100 p-6 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle size={18} />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900">Pending orders</p>
              <p className="text-xs text-gray-500">To handle in the Orders section</p>
            </div>
          </div>
          <span className="text-2xl font-bold text-gray-900">{stats?.pending_orders ?? 0}</span>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-6 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-500 flex items-center justify-center">
              <Box size={18} />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900">Low-stock products</p>
              <p className="text-xs text-gray-500">Stock of 5 or fewer</p>
            </div>
          </div>
          <span className="text-2xl font-bold text-gray-900">{stats?.low_stock ?? 0}</span>
        </div>
      </div>

      {/* Recent orders */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-gray-50">
          <h2 className="font-display text-lg font-bold text-gray-900">Recent orders</h2>
          <Link to="/admin/orders" className="text-sm font-semibold text-primary-600 hover:text-primary-700">
            View all
          </Link>
        </div>
        {orders.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <ShoppingCart size={28} className="text-gray-300" />
            </div>
            <p className="text-gray-600 font-semibold">No orders yet</p>
            <p className="text-gray-400 text-sm mt-1">New orders will appear here</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {orders.map(order => {
              const status = ORDER_STATUSES[order.status] || ORDER_STATUSES.pending
              return (
                <div key={order.id} className="flex items-center justify-between px-5 py-4 hover:bg-gray-50/50 transition-colors">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Order #{order.id}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{formatDate(order.created_at)}</p>
                  </div>
                  <span className={`px-3 py-1.5 rounded-full text-xs font-bold border ${status.color}`}>
                    {status.label}
                  </span>
                  <span className="text-sm font-bold text-gray-900">{formatPrice(order.total_amount)}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
