export default function EmptyState({ title, description, children }) {
  return (
    <div className="empty-state">
      <h2 className="empty-state__title">{title}</h2>
      {description && <p className="empty-state__text">{description}</p>}
      {children}
    </div>
  )
}
