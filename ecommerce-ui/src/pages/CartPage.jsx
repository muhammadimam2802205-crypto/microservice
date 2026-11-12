import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ProductImage from '../components/product/ProductImage'
import QuantityStepper from '../components/cart/QuantityStepper'
import CartSummary from '../components/cart/CartSummary'
import EmptyState from '../components/common/EmptyState'
import ErrorState from '../components/common/ErrorState'
import { useCart } from '../context/CartContext'
import { useUser } from '../context/UserContext'
import { checkoutOrder, getProduct } from '../services/api'
import { formatRupiah } from '../utils/format'

const SKELETON_ROWS = 3

export default function CartPage() {
  const { userId } = useUser()
  const navigate = useNavigate()
  const {
    cart,
    status,
    error,
    refresh,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart()

  const [products, setProducts] = useState({})
  const [productsLoading, setProductsLoading] = useState(true)
  const [pendingItem, setPendingItem] = useState(null)
  const [clearing, setClearing] = useState(false)
  const [checkingOut, setCheckingOut] = useState(false)
  const [actionError, setActionError] = useState(null)

  const productKey = cart.items.map((item) => item.product_id).join(',')

  useEffect(() => {
    if (status !== 'ready') {
      setProducts({})
      setProductsLoading(true)
      return undefined
    }

    if (cart.items.length === 0) {
      setProducts({})
      setProductsLoading(false)
      return undefined
    }

    let ignore = false
    const productIds = [...new Set(cart.items.map((item) => item.product_id))]
    setProductsLoading(true)

    Promise.allSettled(productIds.map((productId) => getProduct(productId)))
      .then((results) => {
        if (ignore) return

        const nextProducts = {}
        results.forEach((result, index) => {
          if (result.status === 'fulfilled' && result.value) {
            nextProducts[productIds[index]] = result.value
          }
        })

        setProducts(nextProducts)
        setProductsLoading(false)
      })

    return () => {
      ignore = true
    }
  }, [status, productKey])

  async function handleQuantityChange(item, nextQuantity) {
    if (nextQuantity < 1) return

    setActionError(null)
    setPendingItem(item.id)

    try {
      await updateQuantity(item.id, nextQuantity)
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setPendingItem(null)
    }
  }

  async function handleRemove(item) {
    setActionError(null)
    setPendingItem(item.id)

    try {
      await removeItem(item.id)
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setPendingItem(null)
    }
  }

  async function handleClear() {
    setActionError(null)
    setClearing(true)

    try {
      await clearCart()
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setClearing(false)
    }
  }

  async function handleCheckout() {
    setActionError(null)
    setCheckingOut(true)

    try {
      const order = await checkoutOrder(userId)

      // order-service mengosongkan keranjang sebagai best effort; muat ulang
      // agar badge dan isi keranjang mencerminkan kondisi sebenarnya.
      // Kegagalan refresh tidak boleh menyembunyikan pesanan yang sudah dibuat.
      try {
        await refresh()
      } catch {
        // Abaikan: halaman pesanan tetap dibuka dan keranjang dimuat ulang
        // saat navigasi berikutnya.
      }

      navigate(`/orders/${order.id}`, {
        state: { message: 'Pesanan berhasil dibuat.' },
      })
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setCheckingOut(false)
    }
  }

  const total = cart.items.reduce((sum, item) => {
    const product = products[item.product_id]
    const price = Number(product?.price)

    if (!product || !Number.isFinite(price)) return sum
    return sum + price * item.quantity
  }, 0)

  return (
    <div className="page">
      <div className="container">
        <header className="page__header">
          <span className="eyebrow">Keranjang</span>
          <h1>Keranjang user {userId}</h1>
          <p className="muted">Item keranjang tersimpan per user pada cart-service.</p>
        </header>

        {actionError && (
          <p className="notice notice--danger cart-alert" role="alert">
            {actionError}
          </p>
        )}

        {status === 'loading' && (
          <div className="cart-list" aria-busy="true">
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <div key={index} className="cart-skeleton card">
                <div className="skeleton skeleton--cart-media" />
                <div className="cart-skeleton__lines">
                  <div className="skeleton skeleton--line" />
                  <div className="skeleton skeleton--line skeleton--short" />
                </div>
              </div>
            ))}
            <span className="visually-hidden">Memuat keranjang…</span>
          </div>
        )}

        {status === 'error' && (
          <ErrorState
            title="Keranjang tidak dapat dimuat"
            description={error}
            onRetry={refresh}
          />
        )}

        {status === 'ready' && cart.items.length === 0 && (
          <EmptyState
            title="Keranjang kosong"
            description="Belum ada produk di keranjang user ini."
          >
            <Link className="btn btn--primary" to="/">
              Lihat produk
            </Link>
          </EmptyState>
        )}

        {status === 'ready' && cart.items.length > 0 && (
          <div className="cart-layout">
            <ul className="cart-list">
              {cart.items.map((item) => {
                const product = products[item.product_id]
                const price = Number(product?.price)
                const hasPrice = product && Number.isFinite(price)
                const isPending = pendingItem === item.id
                const productName = product?.name ?? `Produk #${item.product_id}`

                return (
                  <li key={item.id} className="cart-item card">
                    <div className="cart-item__media">
                      <ProductImage image={product?.image} name={productName} />
                    </div>

                    <div className="cart-item__info">
                      {product ? (
                        <Link
                          className="cart-item__name"
                          to={`/products/${item.product_id}`}
                        >
                          {product.name}
                        </Link>
                      ) : (
                        <span className="cart-item__name">{productName}</span>
                      )}

                      <span className="cart-item__price">
                        {productsLoading
                          ? 'Memuat harga…'
                          : hasPrice
                            ? formatRupiah(price)
                            : 'Harga tidak tersedia'}
                      </span>
                    </div>

                    <div className="cart-item__quantity">
                      <QuantityStepper
                        value={item.quantity}
                        onChange={(next) => handleQuantityChange(item, next)}
                        disabled={isPending || checkingOut}
                        max={product ? Number(product.stock) : undefined}
                        label="jumlah item"
                      />
                    </div>

                    <div className="cart-item__subtotal">
                      <span className="cart-item__subtotal-label">Subtotal</span>
                      <strong>
                        {hasPrice ? formatRupiah(price * item.quantity) : '-'}
                      </strong>
                    </div>

                    <button
                      className="btn btn--secondary cart-item__remove"
                      type="button"
                      onClick={() => handleRemove(item)}
                      disabled={isPending || checkingOut}
                      aria-label={`Hapus ${productName} dari keranjang`}
                    >
                      Hapus
                    </button>
                  </li>
                )
              })}
            </ul>

            <CartSummary
              total={total}
              itemCount={cart.total_quantity}
              onClear={handleClear}
              clearing={clearing}
              clearDisabled={cart.items.length === 0}
              onCheckout={handleCheckout}
              checkingOut={checkingOut}
            />
          </div>
        )}
      </div>
    </div>
  )
}
