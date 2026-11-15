import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import ErrorState from '../components/common/ErrorState'
import { getOrder, payOrder } from '../services/api'
import { formatDateTime, formatRupiah } from '../utils/format'

const STATUS_LABELS = {
  PENDING: 'Menunggu pembayaran',
  PAID: 'Dibayar',
}

function statusLabel(status) {
  return STATUS_LABELS[status] ?? status ?? 'Tidak diketahui'
}

export default function OrderDetailPage() {
  const { id } = useParams()
  const location = useLocation()

  const [order, setOrder] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [paying, setPaying] = useState(false)
  const [actionError, setActionError] = useState(null)
  const [notice, setNotice] = useState(location.state?.message ?? '')

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [id])

  useEffect(() => {
    let ignore = false

    setStatus('loading')
    setError(null)
    setActionError(null)

    getOrder(id)
      .then((data) => {
        if (ignore) return
        if (!data) {
          setStatus('error')
          setError('Pesanan tidak ditemukan.')
          return
        }
        setOrder(data)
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
  }, [id, reloadKey])

  async function handlePay() {
    setActionError(null)
    setNotice('')
    setPaying(true)

    try {
      const updated = await payOrder(order.id)
      setOrder((previous) => ({ ...previous, ...(updated ?? {}), status: 'PAID' }))
      setNotice('Pesanan berhasil dibayar.')
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setPaying(false)
    }
  }

  const items = Array.isArray(order?.items) ? order.items : []
  const isPending = order?.status === 'PENDING'
  const itemCount = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)

  return (
    <div className="page">
      <div className="container">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Beranda</Link>
          <span className="breadcrumb__separator" aria-hidden="true">
            /
          </span>
          <Link to="/orders">Pesanan</Link>
          <span className="breadcrumb__separator" aria-hidden="true">
            /
          </span>
          <span className="breadcrumb__current" aria-current="page">
            Pesanan #{id}
          </span>
        </nav>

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
          <div className="order-detail card" aria-busy="true">
            <div className="skeleton skeleton--line skeleton--short" />
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--line" />
            <div className="skeleton skeleton--line" />
            <span className="visually-hidden">Memuat pesanan…</span>
          </div>
        )}

        {status === 'error' && (
          <>
            <ErrorState
              title="Pesanan tidak dapat dimuat"
              description={error}
              onRetry={() => setReloadKey((key) => key + 1)}
            />
            <p className="order-detail__back">
              <Link className="btn btn--secondary" to="/orders">
                Kembali ke daftar pesanan
              </Link>
            </p>
          </>
        )}

        {status === 'ready' && order && (
          <article className="order-detail card" aria-labelledby="order-detail-title">
            <header className="order-detail__header">
              <div className="order-detail__identity">
                <span className="eyebrow">Detail pesanan</span>
                <h1 id="order-detail-title">Pesanan #{order.id}</h1>
                <p className="muted">
                  Dibuat {formatDateTime(order.created_at)} · user {order.user_id}
                </p>
              </div>

              <span
                className={`order-status order-status--${order.status?.toLowerCase() ?? 'unknown'}`}
              >
                {statusLabel(order.status)}
              </span>
            </header>

            <div className="order-detail__table-wrap">
              <table className="order-table">
                <thead>
                  <tr>
                    <th scope="col">Produk</th>
                    <th scope="col" className="order-table__number">
                      Harga
                    </th>
                    <th scope="col" className="order-table__number">
                      Qty
                    </th>
                    <th scope="col" className="order-table__number">
                      Subtotal
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.product_id}>
                      <th scope="row">
                        <Link to={`/products/${item.product_id}`}>
                          {item.product_name}
                        </Link>
                      </th>
                      <td className="order-table__number" data-label="Harga">
                        {formatRupiah(item.unit_price)}
                      </td>
                      <td className="order-table__number" data-label="Qty">
                        {item.quantity}
                      </td>
                      <td className="order-table__number" data-label="Subtotal">
                        {formatRupiah(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="order-detail__summary">
              <div className="order-detail__summary-row">
                <span>Jumlah item</span>
                <span>{itemCount}</span>
              </div>
              <div className="order-detail__summary-row order-detail__summary-row--total">
                <span>Total pembayaran</span>
                <strong>{formatRupiah(order.total_amount)}</strong>
              </div>
            </div>

            <div className="order-detail__footer">
              <p className="order-detail__note muted">
                {isPending
                  ? 'Pesanan menunggu pembayaran. Tekan “Bayar sekarang” untuk menandai pesanan sudah dibayar.'
                  : 'Pesanan ini sudah dibayar.'}
              </p>

              <div className="order-detail__actions">
                <Link className="btn btn--secondary" to="/orders">
                  Daftar pesanan
                </Link>
                {isPending && (
                  <button
                    className="btn btn--primary"
                    type="button"
                    onClick={handlePay}
                    disabled={paying}
                  >
                    {paying ? 'Memproses…' : 'Bayar sekarang'}
                  </button>
                )}
              </div>
            </div>
          </article>
        )}
      </div>
    </div>
  )
}
