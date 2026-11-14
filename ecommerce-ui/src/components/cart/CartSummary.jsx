import { Link } from 'react-router-dom'
import { formatRupiah } from '../../utils/format'

export default function CartSummary({
  total,
  itemCount,
  onClear,
  clearing,
  clearDisabled,
}) {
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
        Total mengikuti harga produk saat ini.
      </p>

      <div className="cart-summary__actions">
        <Link className="btn btn--primary" to="/">
          Lanjut belanja
        </Link>
        <button
          className="btn btn--danger"
          type="button"
          onClick={onClear}
          disabled={clearDisabled || clearing}
        >
          {clearing ? 'Mengosongkan…' : 'Kosongkan keranjang'}
        </button>
      </div>
    </aside>
  )
}
