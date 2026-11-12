import { Link } from 'react-router-dom'
import { formatRupiah } from '../../utils/format'

export default function CartSummary({
  total,
  itemCount,
  onClear,
  clearing,
  clearDisabled,
  onCheckout,
  checkingOut,
}) {
  const busy = clearing || checkingOut

  return (
    <aside className="cart-summary card" aria-label="Ringkasan keranjang">
      <h2 className="cart-summary__title">Ringkasan</h2>

      <div className="cart-summary__row">
        <span>Jumlah item</span>
        <span>{itemCount}</span>
      </div>

      <div className="cart-summary__row cart-summary__row--total">
        <span>Total</span>
        <strong>{formatRupiah(total)}</strong>
      </div>

      <p className="cart-summary__note muted">
        Checkout membuat pesanan dari isi keranjang lalu mengosongkan keranjang.
        Total mengikuti harga produk saat ini.
      </p>

      <div className="cart-summary__actions">
        <button
          className="btn btn--primary"
          type="button"
          onClick={onCheckout}
          disabled={clearDisabled || busy}
        >
          {checkingOut ? 'Memproses pesanan…' : 'Buat pesanan'}
        </button>
        <Link className="btn btn--secondary" to="/">
          Lanjut belanja
        </Link>
        <button
          className="btn btn--danger"
          type="button"
          onClick={onClear}
          disabled={clearDisabled || busy}
        >
          {clearing ? 'Mengosongkan…' : 'Kosongkan keranjang'}
        </button>
      </div>
    </aside>
  )
}
