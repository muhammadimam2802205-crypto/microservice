import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { createReview } from '../../services/api'

const MAX_COMMENT_LENGTH = 1000

export default function ReviewForm({ productId, onSuccess }) {
  const { user } = useAuth()
  const location = useLocation()

  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [status, setStatus] = useState('idle')
  const [message, setMessage] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()

    if (!rating) {
      setStatus('error')
      setMessage('Pilih rating 1 sampai 5 terlebih dahulu.')
      return
    }

    setStatus('pending')
    setMessage('')

    try {
      await createReview({ productId, userId: user.id, rating, comment })
      setStatus('success')
      setMessage('Review berhasil dikirim.')
      setRating(0)
      setComment('')
      onSuccess?.()
    } catch (error) {
      setStatus('error')
      setMessage(error.message)
    }
  }

  if (!user) {
    return (
      <div className="review-form card">
        <div>
          <h3 className="review-form__title">Beri ulasan</h3>
          <p className="muted">
            <Link to="/login" state={{ from: location.pathname }}>
              Masuk
            </Link>{' '}
            untuk menulis review.
          </p>
        </div>
      </div>
    )
  }

  return (
    <form className="review-form card" onSubmit={handleSubmit}>
      <div>
        <h3 className="review-form__title">Beri ulasan</h3>
        <p className="muted">Review dikirim sebagai {user.name}.</p>
      </div>

      <fieldset className="rating-field">
        <legend className="rating-field__legend">Rating</legend>
        <div className="rating-options">
          {[1, 2, 3, 4, 5].map((value) => (
            <label
              key={value}
              className={
                value <= rating
                  ? 'rating-option rating-option--active'
                  : 'rating-option'
              }
            >
              <input
                className="visually-hidden"
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                onChange={() => setRating(value)}
              />
              <span aria-hidden="true">★</span>
              <span className="visually-hidden">{value} bintang</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="form-field">
        <label htmlFor="review-comment">Komentar (opsional)</label>
        <textarea
          id="review-comment"
          rows={4}
          maxLength={MAX_COMMENT_LENGTH}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder="Tulis pengalaman Anda dengan produk ini…"
        />
        <span className="form-field__hint">
          {comment.length}/{MAX_COMMENT_LENGTH}
        </span>
      </div>

      <div className="review-form__actions">
        <button
          className="btn btn--primary"
          type="submit"
          disabled={status === 'pending'}
        >
          {status === 'pending' ? 'Mengirim…' : 'Kirim review'}
        </button>

        {message && (
          <p
            className={
              status === 'error' ? 'notice notice--danger' : 'notice'
            }
            role="status"
          >
            {message}
          </p>
        )}
      </div>
    </form>
  )
}
