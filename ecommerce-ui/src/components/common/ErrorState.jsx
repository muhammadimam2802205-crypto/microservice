export default function ErrorState({ title = 'Terjadi kesalahan', description, onRetry }) {
  return (
    <div className="error-state" role="alert">
      <h2 className="error-state__title">{title}</h2>
      {description && <p className="error-state__text">{description}</p>}
      {onRetry && (
        <button className="btn btn--secondary" type="button" onClick={onRetry}>
          Coba lagi
        </button>
      )}
    </div>
  )
}
