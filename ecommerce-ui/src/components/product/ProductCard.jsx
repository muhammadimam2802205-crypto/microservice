import { Link } from 'react-router-dom'
import ProductImage from './ProductImage'
import StarRating from './StarRating'
import { formatRupiah } from '../../utils/format'

export default function ProductCard({ product, ratingEntry, ratingsLoading }) {
  const summary = ratingEntry?.summary
  const showRating =
    !ratingsLoading && ratingEntry?.status === 'ready' && summary?.total_reviews > 0
  const stock = Number(product.stock) || 0
  const lowStock = stock > 0 && stock <= 5

  let ratingNode

  if (ratingsLoading) {
    ratingNode = <p className="product-card__rating-empty">Memuat rating…</p>
  } else if (showRating) {
    ratingNode = (
      <StarRating value={summary.average_rating} total={summary.total_reviews} />
    )
  } else if (!ratingEntry || ratingEntry.status === 'error') {
    ratingNode = <p className="product-card__rating-empty">Rating tidak tersedia</p>
  } else {
    ratingNode = <p className="product-card__rating-empty">Belum ada ulasan</p>
  }

  return (
    <Link className="product-card" to={`/products/${product.id}`}>
      <ProductImage image={product.image} name={product.name} />

      <div className="product-card__body">
        <h3 className="product-card__name">{product.name}</h3>
        {ratingNode}

        <div className="product-card__footer">
          <span className="product-card__price">{formatRupiah(product.price)}</span>
          <span
            className={
              lowStock
                ? 'product-card__stock product-card__stock--low'
                : 'product-card__stock'
            }
          >
            {stock === 0 ? 'Stok habis' : `Stok ${stock}`}
          </span>
        </div>
      </div>
    </Link>
  )
}
