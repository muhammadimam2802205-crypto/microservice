export default function CategoryBar({ count }) {
  return (
    <div className="category-bar" aria-label="Kategori produk">
      <span className="category-chip category-chip--active">
        Semua Produk
        {typeof count === 'number' && (
          <span className="category-chip__count">{count}</span>
        )}
      </span>
    </div>
  )
}
