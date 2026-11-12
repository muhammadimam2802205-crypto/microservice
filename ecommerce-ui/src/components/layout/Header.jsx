import { Link, NavLink } from 'react-router-dom'
import UserSelector from './UserSelector'
import CartBadge from './CartBadge'
import { useCart } from '../../context/CartContext'

export default function Header() {
  const { totalQuantity } = useCart()

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link className="brand" to="/" aria-label="mi-pdsku, kembali ke beranda">
          <span className="brand__mark" aria-hidden="true">
            <span className="brand__dot brand__dot--blue" />
            <span className="brand__dot brand__dot--yellow" />
            <span className="brand__dot brand__dot--yellow" />
            <span className="brand__dot brand__dot--blue" />
          </span>
          <span className="brand__name">mi-pdsku</span>
        </Link>

        <UserSelector />

        <NavLink
          className={({ isActive }) =>
            `header-link${isActive ? ' header-link--active' : ''}`
          }
          to="/orders"
        >
          Pesanan
        </NavLink>

        <CartBadge count={totalQuantity} />
      </div>
    </header>
  )
}
