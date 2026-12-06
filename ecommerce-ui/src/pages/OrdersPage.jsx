import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import EmptyState from '../components/common/EmptyState'
import ErrorState from '../components/common/ErrorState'
import { useAuth } from '../auth/AuthContext'
import { getOrders, payOrder } from '../services/api'
import { formatDateTime, formatRupiah } from '../utils/format'

const FILTERS = [
  { value: '', label: 'Semua' },
  { value: 'PENDING', label: 'Menunggu pembayaran' },
  { value: 'PAID', label: 'Dibayar' },
]

const STATUS_LABELS = {
  PENDING: 'Menunggu pembayaran',
  PAID: 'Dibayar',
}

const SKELETON_ROWS = 2

function orderItemCount(order) {
  const items = Array.isArray(order.items) ? order.items : []
  return items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
}

function statusLabel(status) {
  return STATUS_LABELS[status] ?? status ?? 'Tidak diketahui'
}

export default function OrdersPage() {
  const { user } = useAuth()
  const userId = user.id
  const location = useLocation()

  const [filter, setFilter] = useState('')
  const [orders, setOrders] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [payingId, setPayingId] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [notice, setNotice] = useState(location.state?.message ?? '')

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    let ignore = false

    setStatus('loading')
    setError(null)
    setActionError(null)

    getOrders(userId, filter || undefined)
      .then((data) => {
        if (ignore) return
        setOrders(data)
        setStatus('ready')
      })
      .catch((requestError) => {
        if (ignore) return
        setStatus('error')
        setError(requestError.message)
      })

    return () => {
      ignore = true
    }
  }, [userId, filter, reloadKey])

  async function handlePay(orderId) {
    setActionError(null)
    setNotice('')
    setPayingId(orderId)

    try {
      const updated = await payOrder(orderId)
      const paidOrder = updated ?? { status: 'PAID' }

      setOrders((previous) => {
        const next = previous.map((order) =>
          order.id === orderId ? { ...order, ...paidOrder } : order,
        )

        // Filter PENDING dikelola server, jadi pesanan yang sudah dibayar
        // harus keluar dari daftar tanpa menunggu reload.
        return filter === 'PENDING'
          ? next.filter((order) => order.id !== orderId)
          : next
      })

      setNotice(`Pesanan #${orderId} berhasil dibayar.`)
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setPayingId(null)
    }
  }

  const heading = FILTERS.find((option) => option.value === filter)?.label ?? 'Semua pesanan'

  return (
    <div className="page">
      <div className="container">
        <header className="page__header orders-header">
          <span className="eyebrow">Pesanan</span>
          <h1>Pesanan saya</h1>
          <p className="muted">
            Riwayat pesanan {user.name}. Pesanan dibuat dari isi keranjang dan
            disimpan oleh order-service.
          </p>
        </header>

        <div className="order-toolbar">
          <div className="order-filters" role="group" aria-label="Filter status pesanan">
            {FILTERS.map((option) => (
              <button
                key={option.value || 'all'}
                className={`filter-chip${filter === option.value ? ' filter-chip--active' : ''}`}
                type="button"
                onClick={() => setFilter(option.value)}
                aria-pressed={filter === option.value}
              >
                {option.label}
              </button>
            ))}
          </div>

          {status === 'ready' && (
            <span className="order-toolbar__count">
              {orders.length} pesanan
            </span>
          )}
        </div>

        {notice && (
          <p className="notice order-alert" role="status">
            {notice}
          </p>
        )}

        {actionError && (
          <p className="notice notice--danger order-alert" role="alert">
            {actionError}
          </p>
        )}

        {status === 'loading' && (
          <div className="order-list" aria-busy="true">
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <div key={index} className="order-skeleton card">
                <div className="skeleton skeleton--line skeleton--short" />
                <div className="skeleton skeleton--line" />
                <div className="skeleton skeleton--line" />
              </div>
            ))}
            <span className="visually-hidden">Memuat pesanan…</span>
          </div>
        )}

        {status === 'error' && (
          <ErrorState
            title="Pesanan tidak dapat dimuat"
            description={error}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        )}

        {status === 'ready' && orders.length === 0 && (
          <EmptyState
            title={filter ? 'Tidak ada pesanan pada filter ini' : 'Belum ada pesanan'}
            description={
              filter
                ? 'Coba pilih filter lain atau buat pesanan baru dari keranjang.'
                : 'Tambahkan produk ke keranjang lalu buat pesanan pertama user ini.'
            }
          >
            <Link className="btn btn--primary" to="/">
              Lihat produk
            </Link>
          </EmptyState>
        )}

        {status === 'ready' && orders.length > 0 && (
          <>
            <h2 className="visually-hidden">{heading}</h2>
            <ul className="order-list">
              {orders.map((order) => {
                const isPaying = payingId === order.id
                const isPending = order.status === 'PENDING'
                const items = Array.isArray(order.items) ? order.items : []

                return (
                  <li key={order.id} className="order-card card">
                    <div className="order-card__header">
                      <div className="order-card__identity">
                        <strong className="order-card__number">
                          Pesanan #{order.id}
                        </strong>
                        <span className="order-card__date">
                          {formatDateTime(order.created_at)}
                        </span>
                      </div>

                      <span
                        className={`order-status order-status--${order.status?.toLowerCase() ?? 'unknown'}`}
                      >
                        {statusLabel(order.status)}
                      </span>
                    </div>

                    <ul className="order-items">
                      {items.map((item) => (
                        <li key={`${order.id}-${item.product_id}`} className="order-item">
                          <span className="order-item__name">
                            {item.product_name}
                            <span className="order-item__quantity">
                              {' '}
                              × {item.quantity}
                            </span>
                          </span>
                          <span className="order-item__subtotal">
                            {formatRupiah(item.subtotal)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="order-card__footer">
                      <span className="order-card__meta">
                        {orderItemCount(order)} item
                      </span>
                      <span className="order-card__total">
                        Total <strong>{formatRupiah(order.total_amount)}</strong>
                      </span>

                      <div className="order-card__actions">
                        <Link
                          className="btn btn--secondary"
                          to={`/orders/${order.id}`}
                        >
                          Lihat detail
                        </Link>
                        {isPending && (
                          <button
                            className="btn btn--primary"
                            type="button"
                            onClick={() => handlePay(order.id)}
                            disabled={isPaying}
                          >
                            {isPaying ? 'Memproses…' : 'Bayar'}
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
