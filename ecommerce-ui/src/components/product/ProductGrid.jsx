import ProductCard from './ProductCard'

export default function ProductGrid({ products, ratings, ratingsLoading }) {
  return (
    <div className="product-grid">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          ratingEntry={ratings[product.id]}
          ratingsLoading={ratingsLoading}
        />
      ))}
    </div>
  )
}
