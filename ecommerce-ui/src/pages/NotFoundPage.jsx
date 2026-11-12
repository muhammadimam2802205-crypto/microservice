import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="page">
      <div className="container">
        <header className="page__header">
          <span className="eyebrow">404</span>
          <h1>Halaman tidak ditemukan</h1>
          <p className="muted">Alamat yang Anda buka tidak tersedia.</p>
        </header>

        <Link className="btn btn--primary" to="/">
          Kembali ke beranda
        </Link>
      </div>
    </div>
  )
}
