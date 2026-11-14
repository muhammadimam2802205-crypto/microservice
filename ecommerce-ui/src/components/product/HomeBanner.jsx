export default function HomeBanner() {
  return (
    <section className="home-hero" aria-labelledby="home-hero-title">
      <div className="home-hero__content">
        <p className="home-hero__eyebrow">
          <span className="home-hero__eyebrow-dot" aria-hidden="true" />
          Demo Microservices
        </p>

        <h1 id="home-hero-title" className="home-hero__title">
          Belanja produk elektronik dalam satu alur yang sederhana
        </h1>

        <p className="home-hero__text">
          Pilih user, lihat produk, baca ulasan, lalu kelola keranjang. Data
          produk dan ulasan diambil langsung dari layanan backend.
        </p>

        <div className="home-hero__actions">
          <a className="btn btn--primary" href="#produk">
            Lihat Produk
            <span aria-hidden="true">→</span>
          </a>
        </div>

        <div className="home-hero__meta" aria-label="Layanan yang terhubung">
          <span className="home-hero__meta-item">Product</span>
          <span className="home-hero__meta-item">Review</span>
          <span className="home-hero__meta-item">Cart</span>
        </div>
      </div>

      <div className="home-hero__media">
        <img
          className="home-hero__image"
          src="/hero-laptop.jpg"
          alt="Laptop di meja kerja minimalis dengan cahaya alami"
        />
        <span className="home-hero__caption">Editorial Series / 01</span>
      </div>
    </section>
  )
}
