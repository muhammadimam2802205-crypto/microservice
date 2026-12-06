import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import {
  addCartItem,
  clearCart as clearCartRequest,
  getCart,
  removeCartItem,
  updateCartItem,
} from '../services/api'

const CartContext = createContext(null)
const EMPTY_CART = { items: [], total_quantity: 0 }

export function CartProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [cart, setCart] = useState(EMPTY_CART)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)

  const reset = useCallback(() => {
    setCart(EMPTY_CART)
    setStatus('ready')
    setError(null)
  }, [])

  const load = useCallback(async () => {
    if (!userId) {
      reset()
      return
    }

    setStatus('loading')
    setError(null)
    setCart(EMPTY_CART)

    try {
      const data = await getCart(userId)
      setCart(data)
      setStatus('ready')
    } catch (requestError) {
      setError(requestError.message)
      setStatus('error')
    }
  }, [userId, reset])

  useEffect(() => {
    load()
  }, [load])

  // Mengambil ulang cart setelah aksi tulis tanpa menampilkan skeleton.
  const sync = useCallback(async () => {
    if (!userId) {
      reset()
      return EMPTY_CART
    }

    const data = await getCart(userId)
    setCart(data)
    setStatus('ready')
    setError(null)
    return data
  }, [userId, reset])

  const addItem = useCallback(
    async (productId, quantity = 1) => {
      if (!userId) throw new Error('Silakan login terlebih dahulu.')
      await addCartItem({ userId, productId, quantity })
      return sync()
    },
    [userId, sync],
  )

  const updateQuantity = useCallback(
    async (itemId, quantity) => {
      await updateCartItem(itemId, quantity)
      return sync()
    },
    [sync],
  )

  const removeItem = useCallback(
    async (itemId) => {
      await removeCartItem(itemId)
      return sync()
    },
    [sync],
  )

  const clearCart = useCallback(async () => {
    if (!userId) return EMPTY_CART
    await clearCartRequest(userId)
    return sync()
  }, [userId, sync])

  const value = {
    cart,
    totalQuantity: cart.total_quantity,
    status,
    error,
    refresh: load,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart harus dipakai di dalam CartProvider')
  }
  return context
}
