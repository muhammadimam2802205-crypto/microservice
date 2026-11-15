import { Link } from 'react-router-dom'

const SUPPORT_ITEMS = ['Contact Us', 'FAQ', 'Shipping', 'Returns']

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__grid">
          <div className="site-footer__brand">
            <h2 className="site-footer__title">About</h2>
            <Link className="brand" to="/" aria-label="MIMO, kembali ke beranda">
              <span className="brand__mark" aria-hidden="true">
                <span className="brand__cell" />
                <span className="brand__cell brand__cell--soft" />
                <span className="brand__cell brand__cell--soft" />
                <span className="brand__cell" />
              </span>
              <span className="brand__name">MIMO</span>
            </Link>
            <p className="site-footer__description">
              Toko elektronik demo dengan alur belanja terpadu. Produk, ulasan,
              keranjang, dan pesanan diambil langsung dari layanan microservice
              yang berjalan di belakang aplikasi ini.
            </p>
            <p className="site-footer__note">
              Antarmuka ini disiapkan untuk demonstrasi product-service,
              review-service, cart-service, dan order-service.
            </p>
          </div>

          <div>
            <h2 className="site-footer__title">Support</h2>
            <ul className="site-footer__list">
              {SUPPORT_ITEMS.map((item) => (
                <li key={item}>
                  <span title="Halaman support belum tersedia pada demo ini">
                    {item}
                  </span>
                </li>
              ))}
            </ul>
            <p className="site-footer__note">
              Halaman support belum tersedia pada versi demo.
            </p>
          </div>

          <div>
            <h2 className="site-footer__title">Social Media</h2>
            <ul className="site-footer__list">
              <li>
                <a
                  href="https://github.com/muhammadimam2802205-crypto/microservice"
                  target="_blank"
                  rel="noreferrer"
                >
                  GitHub
                </a>
              </li>
              <li>
                <Link to="/cart">Keranjang</Link>
              </li>
              <li>
                <Link to="/orders">Pesanan</Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="site-footer__bottom">
          <span>© 2026 MIMO. Demo microservices.</span>
          <span>Product · Review · Cart · Order</span>
        </div>
      </div>
    </footer>
  )
}
