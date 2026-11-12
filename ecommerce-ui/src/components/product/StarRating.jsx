import { formatRating } from '../../utils/format'

export default function StarRating({ value, total = 0, showCount = true }) {
  const rating = Number(value)
  const hasRating = Number.isFinite(rating) && rating > 0
  const filled = hasRating ? Math.round(rating) : 0

  return (
    <div
      className="star-rating"
      role="img"
      aria-label={
        hasRating
          ? `Rating ${formatRating(rating)} dari 5, ${total} ulasan`
          : 'Belum ada rating'
      }
    >
      <span className="star-rating__stars" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <span
            key={star}
            className={star <= filled ? 'star star--filled' : 'star'}
          >
            ★
          </span>
        ))}
      </span>
      {hasRating && (
        <span className="star-rating__value" aria-hidden="true">
          {formatRating(rating)}
        </span>
      )}
      {hasRating && showCount && (
        <span className="star-rating__count" aria-hidden="true">
          ({total})
        </span>
      )}
    </div>
  )
}
