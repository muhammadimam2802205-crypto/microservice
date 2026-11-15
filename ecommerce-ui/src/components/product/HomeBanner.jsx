import { Link } from 'react-router-dom'

export default function HomeBanner() {
  return (
    <section className="shop-banner" aria-labelledby="shop-banner-title">
      <img
        className="shop-banner__image"
        src="/hero-shop.jpg"
        alt=""
        aria-hidden="true"
      />
      <div className="shop-banner__overlay" aria-hidden="true" />

      <div className="shop-banner__content">
        <p className="shop-banner__eyebrow">Koleksi Elektronik</p>
        <h1 id="shop-banner-title" className="shop-banner__title">
          Shop
        </h1>
        <nav className="shop-banner__breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Beranda</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Shop</span>
        </nav>
      </div>
    </section>
  )
}
