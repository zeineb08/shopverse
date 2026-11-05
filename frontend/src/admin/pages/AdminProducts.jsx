import { useEffect, useState, useCallback } from 'react'
import { Search, Plus, Pencil, Trash2, Package, Loader2, X, ImageOff } from 'lucide-react'
import {
  getAdminProducts,
  createAdminProduct,
  updateAdminProduct,
  deleteAdminProduct,
  PRODUCT_CATEGORIES,
  formatPrice,
} from '../adminApi'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import Pagination from '../components/Pagination'
import { useToast } from '../components/Toast'

const EMPTY_FORM = {
  name: '',
  description: '',
  category: PRODUCT_CATEGORIES[0],
  price: '',
  original_price: '',
  stock: 0,
  rating: 0,
  review_count: 0,
  badge: '',
  emoji: '',
  color: '',
  image_url: '',
}

function ProductFormModal({ open, product, onClose, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [imagePreview, setImagePreview] = useState('')
  const [imageStatus, setImageStatus] = useState('idle')

  useEffect(() => {
    if (open) {
      setForm(product ? { ...EMPTY_FORM, ...product } : EMPTY_FORM)
      setErrors({})
      setImagePreview('')
      setImageStatus('idle')
    }
  }, [open, product])

  // Wait for the admin to stop typing before testing the URL, so partial
  // URLs do not produce a stream of failed image requests.
  useEffect(() => {
    const url = form.image_url.trim()
    if (!url) {
      setImagePreview('')
      setImageStatus('idle')
      return
    }
    const timer = setTimeout(() => {
      setImagePreview(url)
      setImageStatus('loading')
    }, 600)
    return () => clearTimeout(timer)
  }, [form.image_url])

  const setField = (field) => (e) => {
    setForm(prev => ({ ...prev, [field]: e.target.value }))
    setErrors(prev => ({ ...prev, [field]: undefined }))
  }

  const validate = () => {
    const next = {}
    if (!form.name.trim()) next.name = 'Product name is required'
    if (!form.category) next.category = 'Category is required'
    if (form.price === '' || Number(form.price) <= 0) next.price = 'Price must be greater than 0'
    if (Number(form.stock) < 0) next.stock = 'Stock cannot be negative'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description,
        category: form.category,
        price: Number(form.price),
        original_price: Number(form.original_price) || 0,
        stock: Number(form.stock) || 0,
        rating: Number(form.rating) || 0,
        review_count: Number(form.review_count) || 0,
        badge: form.badge,
        emoji: form.emoji,
        color: form.color,
        image_url: form.image_url,
      }
      if (product) {
        await updateAdminProduct(product.id, payload)
        toast('success', 'Product updated successfully')
      } else {
        await createAdminProduct(payload)
        toast('success', 'Product created successfully')
      }
      onSaved()
      onClose()
    } catch (err) {
      toast('error', err.response?.data?.error || 'Something went wrong')
    } finally {
      setSaving(false)
    }
  }

  const inputClass = (field) =>
    `w-full pl-4 pr-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-400 transition-all text-sm bg-gray-50/50 ${
      errors[field] ? 'border-red-300' : 'border-gray-200'
    }`

  return (
    <Modal open={open} onClose={saving ? () => {} : onClose} title={product ? 'Edit product' : 'New product'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">Product name *</label>
          <input
            type="text"
            value={form.name}
            onChange={setField('name')}
            className={inputClass('name')}
            placeholder="e.g. Wireless headphones"
          />
          {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">Description</label>
          <textarea
            value={form.description}
            onChange={setField('description')}
            rows={3}
            className={inputClass('description')}
            placeholder="Detailed product description"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Category *</label>
            <select value={form.category} onChange={setField('category')} className={inputClass('category')}>
              {PRODUCT_CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            {errors.category && <p className="text-xs text-red-500 mt-1">{errors.category}</p>}
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Stock *</label>            <input
              type="number"
              min="0"
              value={form.stock}
              onChange={setField('stock')}
              className={inputClass('stock')}
              placeholder="0 = unlimited"
            />
            {errors.stock && <p className="text-xs text-red-500 mt-1">{errors.stock}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Price ($) *</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.price}
              onChange={setField('price')}
              className={inputClass('price')}
              placeholder="e.g. 29.99"
            />
            {errors.price && <p className="text-xs text-red-500 mt-1">{errors.price}</p>}
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Original price ($)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.original_price}
              onChange={setField('original_price')}
              className={inputClass('original_price')}
              placeholder="e.g. 49.99"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Badge</label>
            <input
              type="text"
              value={form.badge}
              onChange={setField('badge')}
              className={inputClass('badge')}
              placeholder="e.g. New"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Emoji</label>
            <input
              type="text"
              value={form.emoji}
              onChange={setField('emoji')}
              className={inputClass('emoji')}
              placeholder="🎧"
              maxLength={4}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Image (URL)</label>            <input
              type="text"
              value={form.image_url}
              onChange={setField('image_url')}
              className={inputClass('image_url')}
              placeholder="https://…"
            />
          </div>
        </div>

        {imagePreview && (
          <div className="flex items-center space-x-3 rounded-xl border border-gray-200 bg-gray-50/60 p-3">
            <div className="w-16 h-16 rounded-lg overflow-hidden bg-white border border-gray-200 flex items-center justify-center flex-shrink-0">
              {imageStatus === 'error' ? (
                <ImageOff size={22} className="text-red-400" />
              ) : (
                <img
                  key={imagePreview}
                  src={imagePreview}
                  alt="Product preview"
                  className="w-full h-full object-cover"
                  onLoad={() => setImageStatus('ok')}
                  onError={() => setImageStatus('error')}
                />
              )}
            </div>
            <div className="min-w-0 text-xs">
              {imageStatus === 'loading' && <p className="text-gray-400">Checking image…</p>}
              {imageStatus === 'ok' && <p className="font-medium text-green-600">Image loaded successfully</p>}
              {imageStatus === 'error' && (
                <>
                  <p className="font-medium text-red-500">Image could not be loaded</p>
                  <p className="text-gray-400 mt-0.5">
                    Paste a direct image link (ending in .jpg, .png or .webp), not a search-results page.
                  </p>
                </>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end space-x-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center space-x-2 bg-gradient-to-r from-primary-600 to-purple-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:shadow-lg hover:shadow-primary-600/25 transition-all disabled:opacity-60"
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            <span>{product ? 'Save changes' : 'Create product'}</span>
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function AdminProducts() {
  const toast = useToast()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })

  const [formOpen, setFormOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [deletingProduct, setDeletingProduct] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const params = { page, limit: 10 }
      if (search.trim()) params.search = search.trim()
      if (category) params.category = category
      const res = await getAdminProducts(params)
      setProducts(res.data.items || [])
      setPagination({ total: res.data.total || 0, totalPages: res.data.total_pages || 1 })
    } catch {
      setProducts([])
      setPagination({ total: 0, totalPages: 1 })
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [page, search, category])

  useEffect(() => {
    const timer = setTimeout(fetchProducts, 250)
    return () => clearTimeout(timer)
  }, [fetchProducts])

  useEffect(() => { setPage(1) }, [search, category])

  const openCreate = () => {
    setEditingProduct(null)
    setFormOpen(true)
  }

  const openEdit = (product) => {
    setEditingProduct(product)
    setFormOpen(true)
  }

  const handleDelete = async () => {
    if (!deletingProduct) return
    setDeleting(true)
    try {
      await deleteAdminProduct(deletingProduct.id)
      toast('success', 'Product deleted successfully')
      setDeletingProduct(null)
      fetchProducts()
    } catch (err) {
      toast('error', err.response?.data?.error || 'Unable to delete the product')
      setDeletingProduct(null)
    } finally {
      setDeleting(false)
    }
  }

  const hasLowStock = (product) => product.stock !== undefined && product.stock <= 5 && product.stock > 0

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold text-gray-900">Product management</h1>
          <p className="text-gray-500 mt-1">{pagination.total} product{pagination.total !== 1 ? 's' : ''} in catalog</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center space-x-2 bg-gradient-to-r from-primary-600 to-purple-600 text-white px-5 py-3 rounded-xl text-sm font-semibold hover:shadow-lg hover:shadow-primary-600/25 transition-all hover:-translate-y-0.5"
        >
          <Plus size={16} />
          <span>New product</span>
        </button>
      </div>

      {/* Search + filter */}
      <div className="bg-white rounded-2xl border border-gray-100 p-4 mb-6 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search a product…"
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
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="py-3 px-4 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 bg-gray-50/50 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-400"
        >
          <option value="">All categories</option>
          {PRODUCT_CATEGORIES.map(cat => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
      </div>

      {/* Content */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Package size={28} className="text-red-300" />
          </div>
          <p className="text-gray-900 font-bold text-lg">Failed to load</p>
          <p className="text-gray-400 text-sm mt-1">Unable to fetch products. Please try again later.</p>
          <button
            onClick={fetchProducts}
            className="mt-4 px-4 py-2 rounded-xl bg-primary-50 text-primary-600 text-sm font-semibold hover:bg-primary-100"
          >
            Retry
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Search size={28} className="text-gray-300" />
          </div>
          <p className="text-gray-900 font-bold text-lg">No products found</p>
          <p className="text-gray-400 text-sm mt-1">Try a different search or create a new product</p>
          <button
            onClick={openCreate}
            className="mt-4 inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-gradient-to-r from-primary-600 to-purple-600 text-white text-sm font-semibold"
          >
            <Plus size={16} />
            <span>New product</span>
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden animate-fade-in">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/50">
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Product</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Category</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Price</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Stock</th>
                  <th className="px-5 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {products.map(product => (
                  <tr key={product.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center space-x-3">
                        <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${product.color || 'from-gray-100 to-gray-200'} flex items-center justify-center flex-shrink-0`}>
                          {product.image_url ? (
                            <img src={product.image_url} alt={product.name} className="w-full h-full object-cover rounded-xl" />
                          ) : (
                            <span className="text-lg">{product.emoji || '🛍️'}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate max-w-[240px]">{product.name}</p>
                          {product.badge && (
                            <span className="text-[10px] font-bold text-primary-600 uppercase">{product.badge}</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="text-xs font-semibold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full">{product.category}</span>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm font-bold text-gray-900">{formatPrice(product.price)}</p>
                      {product.original_price > product.price && (
                        <p className="text-xs text-gray-400 line-through">{formatPrice(product.original_price)}</p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`text-sm font-bold ${
                        product.stock === 0
                          ? 'text-gray-400'
                          : hasLowStock(product)
                            ? 'text-amber-600'
                            : 'text-green-600'
                      }`}>
                        {product.stock === 0 ? 'Unlimited' : product.stock}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => openEdit(product)}
                          className="p-2 rounded-lg text-gray-500 hover:text-primary-600 hover:bg-primary-50 transition-all"
                          title="Edit"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => setDeletingProduct(product)}
                          className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all"
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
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

      <ProductFormModal
        open={formOpen}
        product={editingProduct}
        onClose={() => setFormOpen(false)}
        onSaved={fetchProducts}
      />

      <ConfirmDialog
        open={!!deletingProduct}
        onClose={() => setDeletingProduct(null)}
        onConfirm={handleDelete}
        title="Delete product"
        message={`Are you sure you want to delete "${deletingProduct?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        loading={deleting}
      />
    </div>
  )
}
