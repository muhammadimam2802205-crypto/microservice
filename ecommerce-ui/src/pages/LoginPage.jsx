// Halaman login: username dan password, lalu kembali ke halaman yang tadi dituju.
import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export default function LoginPage() {
  const { user, notice, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from ?? '/'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  // Sudah login: tidak perlu melihat halaman ini.
  if (user) return <Navigate to={from} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await login(username, password)
      navigate(from, { replace: true })
    } catch (requestError) {
      setError(requestError.message)
      setSubmitting(false)
    }
  }

  return (
    <div className="page">
      <div className="container auth-page">
        <form className="card auth-card" onSubmit={handleSubmit}>
          <div>
            <p className="eyebrow">Akun</p>
            <h1 className="auth-card__title">Masuk</h1>
            <p className="muted auth-card__subtitle">
              Masuk untuk melihat keranjang, menulis review, dan membuat pesanan.
            </p>
          </div>

          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}

          <div className="form-field">
            <label htmlFor="login-username">Username</label>
            <input
              id="login-username"
              type="text"
              value={username}
              autoComplete="username"
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              value={password}
              autoComplete="current-password"
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          {error && (
            <p className="notice notice--danger" role="alert">
              {error}
            </p>
          )}

          <button className="btn btn--primary auth-card__submit" type="submit" disabled={submitting}>
            {submitting ? 'Memeriksa…' : 'Masuk'}
          </button>

          <p className="muted auth-card__hint">
            Akun contoh: budi, siti, atau admin. Password: rahasia123
          </p>
        </form>
      </div>
    </div>
  )
}
