import { Link } from 'react-router-dom'

export default function CartBadge({ count = 0 }) {
  return (
    <Link className="cart-link" to="/cart" aria-label={`Keranjang, ${count} item`}>
      <svg
        className="cart-link__icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 4h2l2.4 10.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L21 8H6" />
        <circle cx="10" cy="20" r="1.5" />
        <circle cx="17" cy="20" r="1.5" />
      </svg>
      <span className="cart-link__label">Keranjang</span>
      <span className="cart-link__badge" aria-hidden="true">
        {count}
      </span>
    </Link>
  )
}
