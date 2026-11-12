export default function HomeBanner() {
  return (
    <section className="home-banner" aria-labelledby="home-banner-title">
      <div className="home-banner__content">
        <p className="home-banner__eyebrow">Demo Microservices</p>
        <h1 id="home-banner-title" className="home-banner__title">
          Belanja produk elektronik dalam satu alur yang sederhana
        </h1>
        <p className="home-banner__text">
          Pilih user, lihat produk, baca ulasan, lalu kelola keranjang. Data produk
          dan ulasan diambil langsung dari layanan backend.
        </p>
        <a className="btn btn--primary" href="#produk">
          Lihat Produk
        </a>
      </div>

      <div className="home-banner__art" aria-hidden="true">
        <span className="home-banner__shape home-banner__shape--blue" />
        <span className="home-banner__shape home-banner__shape--yellow" />
        <span className="home-banner__shape home-banner__shape--outline" />
      </div>
    </section>
  )
}
