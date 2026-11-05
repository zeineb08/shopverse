import { useState, useEffect, createContext, useCallback } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Navbar from './components/Navbar'
import CartSidebar from './components/CartSidebar'
import AuthPage from './pages/AuthPage'
import HomePage from './pages/HomePage'
import ProductsPage from './pages/ProductsPage'
import CartPage from './pages/CartPage'
import OrdersPage from './pages/OrdersPage'
import WishlistPage from './pages/WishlistPage'
import AdminLayout from './admin/AdminLayout'
import AdminDashboard from './admin/pages/AdminDashboard'
import AdminProducts from './admin/pages/AdminProducts'
import AdminCustomers from './admin/pages/AdminCustomers'
import AdminOrders from './admin/pages/AdminOrders'
import { api } from './api'

export const AppContext = createContext()

function App() {
  const [user, setUser] = useState(null)
  const [cart, setCart] = useState([])
  const [wishlist, setWishlist] = useState(() => {
    const saved = localStorage.getItem('wishlist')
    return saved ? JSON.parse(saved) : []
  })
  const [cartOpen, setCartOpen] = useState(false)
  const [loading, setLoading] = useState(true)

  const fetchCart = useCallback(async () => {
    try {
      const res = await api.get('/api/cart')
      setCart(res.data || [])
    } catch {
      setCart([])
    }
  }, [])

  useEffect(() => {
    const token = localStorage.getItem('token')
    const savedUser = localStorage.getItem('user')
    if (token && savedUser) {
      setUser(JSON.parse(savedUser))
      fetchCart()
    }
    setLoading(false)
  }, [fetchCart])

  useEffect(() => {
    localStorage.setItem('wishlist', JSON.stringify(wishlist))
  }, [wishlist])

  const login = async (email, password) => {
    const res = await api.post('/api/auth/login', { email, password })
    localStorage.setItem('token', res.data.token)
    localStorage.setItem('user', JSON.stringify(res.data.user))
    setUser(res.data.user)
    await fetchCart()
    return res.data
  }

  const register = async (name, email, password) => {
    const res = await api.post('/api/auth/register', { name, email, password })
    localStorage.setItem('token', res.data.token)
    localStorage.setItem('user', JSON.stringify(res.data.user))
    setUser(res.data.user)
    return res.data
  }

  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
    setCart([])
  }

  const addToCart = async (productId, quantity = 1) => {
    if (!user) return
    const res = await api.post('/api/cart', { product_id: productId, quantity })
    await fetchCart()
    setCartOpen(true)
    return res.data
  }

  const updateCartItem = async (itemId, quantity) => {
    await api.put(`/api/cart/${itemId}`, { quantity })
    await fetchCart()
  }

  const removeCartItem = async (itemId) => {
    await api.delete(`/api/cart/${itemId}`)
    await fetchCart()
  }

  const placeOrder = async () => {
    const res = await api.post('/api/orders')
    setCart([])
    return res.data
  }

  const toggleWishlist = (product) => {
    setWishlist(prev => {
      const exists = prev.find(p => p.id === product.id)
      if (exists) return prev.filter(p => p.id !== product.id)
      return [...prev, product]
    })
  }

  // Guard: only authenticated administrators may reach the admin dashboard.
  // Regular clients and visitors are redirected to the home page.
  const AdminRoute = ({ children }) => {
    if (!user) return <Navigate to="/auth" replace />
    if (user.role !== 'admin') return <Navigate to="/" replace />
    return children
  }

  const cartTotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <AppContext.Provider value={{
      user, cart, wishlist, cartTotal, cartCount, api,
      login, register, logout,
      addToCart, updateCartItem, removeCartItem, fetchCart, placeOrder,
      toggleWishlist, setCartOpen,
    }}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <CartSidebar open={cartOpen} onClose={() => setCartOpen(false)} />
        <main>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/auth" element={user ? <Navigate to="/" /> : <AuthPage />} />
            <Route path="/cart" element={user ? <CartPage /> : <Navigate to="/auth" />} />
            <Route path="/orders" element={user ? <OrdersPage /> : <Navigate to="/auth" />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
              <Route index element={<AdminDashboard />} />
              <Route path="products" element={<AdminProducts />} />
              <Route path="customers" element={<AdminCustomers />} />
              <Route path="orders" element={<AdminOrders />} />
            </Route>
          </Routes>
        </main>
      </div>
    </AppContext.Provider>
  )
}

export default App
