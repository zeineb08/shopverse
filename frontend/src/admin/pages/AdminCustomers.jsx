import { useEffect, useState, useCallback } from 'react'
import { Search, Users, X, Mail, Package, Eye, Pencil, UserX, UserCheck, ShieldCheck } from 'lucide-react'
import { useToast } from '../components/Toast'
import {
  getAdminCustomers,
  getAdminCustomer,
  updateAdminCustomer,
  setAdminCustomerActive,
  ORDER_STATUSES,
  formatPrice,
  formatDate,
} from '../adminApi'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import Pagination from '../components/Pagination'

function CustomerDetailModal({ open, customer, onClose }) {
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open || !customer) return
    let cancelled = false
    const fetchDetail = async () => {
      setLoading(true)
      try {
        const res = await getAdminCustomer(customer.id)
        if (!cancelled) setDetail(res.data)
      } catch {
        if (!cancelled) setDetail(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchDetail()
    return () => { cancelled = true }
  }, [open, customer])

  return (
    <Modal open={open} onClose={onClose} title={`Customer: ${customer?.name || ''}`}>
      {loading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-16 bg-gray-100 rounded-xl" />
          <div className="h-24 bg-gray-100 rounded-xl" />
          <div className="h-24 bg-gray-100 rounded-xl" />
        </div>
      ) : !detail ? (
        <div className="py-8 text-center text-gray-500">
          <p className="font-semibold">Failed to load</p>
          <p className="text-sm text-gray-400 mt-1">Unable to fetch the customer details</p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="bg-gray-50/80 rounded-xl p-4 grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-gray-400 font-semibold uppercase">Email</p>
              <p className="text-sm font-medium text-gray-800 flex items-center space-x-1.5 mt-0.5">
                <Mail size={14} className="text-gray-400" />
                <span className="truncate">{detail.customer.email}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-400 font-semibold uppercase">Signed up</p>
              <p className="text-sm font-medium text-gray-800 mt-0.5">{formatDate(detail.customer.created_at)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 font-semibold uppercase">Status</p>
              <p className={`text-sm font-bold mt-0.5 ${detail.customer.is_active ? 'text-green-600' : 'text-red-500'}`}>
                {detail.customer.is_active ? 'Active' : 'Disabled'}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-400 font-semibold uppercase">Total spent</p>
              <p className="text-sm font-bold text-gray-900 mt-0.5">{formatPrice(detail.customer.total_spent)}</p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-gray-900 mb-2 flex items-center space-x-2">
              <Package size={15} className="text-primary-600" />
              <span>Orders ({detail.orders?.length || 0})</span>
            </h3>
            {!detail.orders || detail.orders.length === 0 ? (
              <div className="py-6 text-center bg-gray-50/80 rounded-xl">
                <p className="text-gray-500 text-sm font-medium">No orders</p>
                <p className="text-gray-400 text-xs mt-1">This customer hasn&apos;t placed any order yet</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl overflow-hidden">
                {detail.orders.map(order => {
                  const status = ORDER_STATUSES[order.status] || ORDER_STATUSES.pending
                  return (
                    <div key={order.id} className="flex items-center justify-between px-4 py-3">
                      <div>
                        <p className="text-sm font-semibold text-gray-900">#{order.id}</p>
                        <p className="text-xs text-gray-400">{formatDate(order.created_at)}</p>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${status.color}`}>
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
      )}
    </Modal>
  )
}

function CustomerEditModal({ open, customer, onClose, onSaved }) {
  const toast = useToast()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open && customer) {
      setName(customer.name)
      setEmail(customer.email)
    }
  }, [open, customer])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!name.trim()) { toast('error', 'Name cannot be empty'); return }
    if (!email.trim()) { toast('error', 'Email cannot be empty'); return }
    setSaving(true)
    try {
      await updateAdminCustomer(customer.id, { name: name.trim(), email: email.trim() })
      toast('success', 'Customer updated successfully')
      onSaved()
      onClose()
    } catch (err) {
      toast('error', err.response?.data?.error || 'Unable to update the customer')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Edit customer" maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-400 text-sm bg-gray-50/50"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-400 text-sm bg-gray-50/50"
          />
        </div>
        <div className="flex items-center justify-end space-x-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center space-x-2 bg-gradient-to-r from-primary-600 to-purple-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:shadow-lg transition-all disabled:opacity-60"
          >
            <span>{saving ? 'Saving…' : 'Save'}</span>
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function AdminCustomers() {
  const toast = useToast()
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })

  const [detailCustomer, setDetailCustomer] = useState(null)
  const [editCustomer, setEditCustomer] = useState(null)
  const [deactivating, setDeactivating] = useState(null)
  const [activating, setActivating] = useState(null)
  const [toggling, setToggling] = useState(false)

  const fetchCustomers = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const params = { page, limit: 10 }
      if (search.trim()) params.search = search.trim()
      if (roleFilter) params.role = roleFilter
      const res = await getAdminCustomers(params)
      setCustomers(res.data.items || [])
      setPagination({ total: res.data.total || 0, totalPages: res.data.total_pages || 1 })
    } catch {
      setCustomers([])
      setPagination({ total: 0, totalPages: 1 })
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [page, search, roleFilter])

  useEffect(() => {
    const timer = setTimeout(fetchCustomers, 250)
    return () => clearTimeout(timer)
  }, [fetchCustomers])

  useEffect(() => { setPage(1) }, [search, roleFilter])

  const confirmDeactivate = async () => {
    if (!deactivating) return
    setToggling(true)
    try {
      await setAdminCustomerActive(deactivating.id, false)
      toast('success', 'Customer account deactivated successfully')
      setDeactivating(null)
      fetchCustomers()
    } catch (err) {
      toast('error', err.response?.data?.error || 'Unable to deactivate the account')
      setDeactivating(null)
    } finally {
      setToggling(false)
    }
  }

  const confirmActivate = async () => {
    if (!activating) return
    setToggling(true)
    try {
      await setAdminCustomerActive(activating.id, true)
      toast('success', 'Customer account activated successfully')
      setActivating(null)
      fetchCustomers()
    } catch (err) {
      toast('error', err.response?.data?.error || 'Unable to activate the account')
      setActivating(null)
    } finally {
      setToggling(false)
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-gray-900">Customer management</h1>
        <p className="text-gray-500 mt-1">{pagination.total} registered account{pagination.total !== 1 ? 's' : ''}</p>
      </div>

      {/* Search + filter */}
      <div className="bg-white rounded-2xl border border-gray-100 p-4 mb-6 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email…"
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
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="py-3 px-4 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 bg-gray-50/50 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
        >
          <option value="">All roles</option>
          <option value="client">Customers</option>
          <option value="admin">Administrators</option>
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
            <Users size={28} className="text-red-300" />
          </div>
          <p className="text-gray-900 font-bold text-lg">Failed to load</p>
          <p className="text-gray-400 text-sm mt-1">Unable to fetch customers. Please try again later.</p>
          <button
            onClick={fetchCustomers}
            className="mt-4 px-4 py-2 rounded-xl bg-primary-50 text-primary-600 text-sm font-semibold hover:bg-primary-100"
          >
            Retry
          </button>
        </div>
      ) : customers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Search size={28} className="text-gray-300" />
          </div>
          <p className="text-gray-900 font-bold text-lg">No customers found</p>
          <p className="text-gray-400 text-sm mt-1">Try a different search or filter</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden animate-fade-in">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/50">
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Customer</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Role</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Orders</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Total spent</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {customers.map(customer => (
                  <tr key={customer.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center space-x-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                          <span className="text-white text-xs font-bold">{customer.name?.charAt(0)?.toUpperCase()}</span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">{customer.name}</p>
                          <p className="text-xs text-gray-400 truncate max-w-[200px]">{customer.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {customer.role === 'admin' ? (
                        <span className="inline-flex items-center space-x-1 text-xs font-bold text-purple-600 bg-purple-50 px-2.5 py-1 rounded-full">
                          <ShieldCheck size={12} />
                          <span>Admin</span>
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full">Customer</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-sm font-semibold text-gray-700">{customer.order_count}</td>
                    <td className="px-5 py-4 text-sm font-bold text-gray-900">{formatPrice(customer.total_spent)}</td>
                    <td className="px-5 py-4">
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                        customer.is_active ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-500'
                      }`}>
                        {customer.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => setDetailCustomer(customer)}
                          className="p-2 rounded-lg text-gray-500 hover:text-primary-600 hover:bg-primary-50 transition-all"
                          title="View profile"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => setEditCustomer(customer)}
                          className="p-2 rounded-lg text-gray-500 hover:text-primary-600 hover:bg-primary-50 transition-all"
                          title="Edit"
                        >
                          <Pencil size={16} />
                        </button>
                        {customer.is_active ? (
                          <button
                            onClick={() => setDeactivating(customer)}
                            className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all"
                            title="Deactivate account"
                          >
                            <UserX size={16} />
                          </button>
                        ) : (
                          <button
                            onClick={() => setActivating(customer)}
                            className="p-2 rounded-lg text-gray-400 hover:text-green-600 hover:bg-green-50 transition-all"
                            title="Activate account"
                          >
                            <UserCheck size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-5 pb-4">
            <Pagination page={page} totalPages={pagination.totalPages} onPageChange={setPage} />
          </div>
        </div>
      )}

      <CustomerDetailModal
        open={!!detailCustomer}
        customer={detailCustomer}
        onClose={() => setDetailCustomer(null)}
      />

      <CustomerEditModal
        open={!!editCustomer}
        customer={editCustomer}
        onClose={() => setEditCustomer(null)}
        onSaved={fetchCustomers}
      />

      <ConfirmDialog
        open={!!deactivating}
        onClose={() => setDeactivating(null)}
        onConfirm={confirmDeactivate}
        title="Deactivate account"
        message={`Are you sure you want to deactivate "${deactivating?.name}"'s account? They will no longer be able to sign in to the store.`}
        confirmLabel="Deactivate"
        loading={toggling}
      />

      <ConfirmDialog
        open={!!activating}
        onClose={() => setActivating(null)}
        onConfirm={confirmActivate}
        title="Activate account"
        message={`Re-activate "${activating?.name}"'s account?`}
        confirmLabel="Activate"
        loading={toggling}
      />
    </div>
  )
}
