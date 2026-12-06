import { Link, NavLink } from 'react-router-dom'
import CartBadge from './CartBadge'
import { useAuth } from '../../auth/AuthContext'
import { useCart } from '../../context/CartContext'

export default function Header() {
  const { totalQuantity } = useCart()
  const { user, logout } = useAuth()

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link className="brand" to="/" aria-label="MIMO, kembali ke beranda">
          <span className="brand__mark" aria-hidden="true">
            <span className="brand__cell" />
            <span className="brand__cell brand__cell--soft" />
            <span className="brand__cell brand__cell--soft" />
            <span className="brand__cell" />
          </span>
          <span className="brand__name">MIMO</span>
        </Link>

        <nav className="site-nav" aria-label="Navigasi utama">
          <NavLink
            end
            className={({ isActive }) =>
              `site-nav__link site-nav__link--home${isActive ? ' site-nav__link--active' : ''}`
            }
            to="/"
          >
            Beranda
          </NavLink>
          <Link className="site-nav__link site-nav__link--catalog" to="/#produk">
            Katalog
          </Link>
          <NavLink
            className={({ isActive }) =>
              `site-nav__link site-nav__link--orders${isActive ? ' site-nav__link--active' : ''}`
            }
            to="/orders"
          >
            Pesanan
          </NavLink>
        </nav>

        <div className="site-header__actions">
          {user ? (
            <div className="user-chip">
              <span className="user-chip__name">{user.name}</span>
              {user.role === 'admin' && <span className="user-chip__role">admin</span>}
              <button className="user-chip__logout" type="button" onClick={logout}>
                Keluar
              </button>
            </div>
          ) : (
            <Link className="btn btn--secondary header-login" to="/login">
              Masuk
            </Link>
          )}
          <CartBadge count={totalQuantity} />
        </div>
      </div>
    </header>
  )
}
