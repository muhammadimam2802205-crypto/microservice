import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import ProductImage from '../components/product/ProductImage'
import StarRating from '../components/product/StarRating'
import QuantityStepper from '../components/cart/QuantityStepper'
import ReviewForm from '../components/review/ReviewForm'
import ErrorState from '../components/common/ErrorState'
import { useAuth } from '../auth/AuthContext'
import { useCart } from '../context/CartContext'
import { deleteProduct, getProduct, getProductReviews } from '../services/api'
import { formatDate, formatRating, formatRupiah } from '../utils/format'

export default function ProductDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const { addItem } = useCart()
  const navigate = useNavigate()
  const location = useLocation()

  const [product, setProduct] = useState(null)
  const [productStatus, setProductStatus] = useState('loading')
  const [productError, setProductError] = useState(null)

  const [reviewData, setReviewData] = useState({ summary: null, reviews: [] })
  const [reviewsStatus, setReviewsStatus] = useState('loading')
  const [reviewsKey, setReviewsKey] = useState(0)

  const [quantity, setQuantity] = useState(1)
  const [addStatus, setAddStatus] = useState('idle')
  const [addMessage, setAddMessage] = useState('')
  const [deleting, setDeleting] = useState(false)

  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    window.scrollTo(0, 0)
    setQuantity(1)
    setAddStatus('idle')
    setAddMessage('')
  }, [id])

  useEffect(() => {
    let ignore = false

    setProductStatus('loading')
    setProductError(null)

    getProduct(id)
      .then((data) => {
        if (ignore) return
        if (!data) {
          setProductStatus('error')
          setProductError('Produk tidak ditemukan.')
          return
        }
        setProduct(data)
        setProductStatus('ready')
      })
      .catch((error) => {
        if (ignore) return
        setProductStatus('error')
        setProductError(error.message)
      })

    return () => {
      ignore = true
    }
  }, [id, reloadKey])

  useEffect(() => {
    let ignore = false

    setReviewsStatus('loading')
    setReviewData({ summary: null, reviews: [] })

    getProductReviews(id)
      .then((data) => {
        if (ignore) return
        setReviewData(data)
        setReviewsStatus('ready')
      })
      .catch(() => {
        if (ignore) return
        setReviewsStatus('error')
      })

    return () => {
      ignore = true
    }
  }, [id, reloadKey, reviewsKey])

  async function handleAddToCart() {
    // Belum login: arahkan ke halaman login, lalu kembali ke produk ini.
    if (!user) {
      navigate('/login', { state: { from: location.pathname } })
      return
    }

    setAddStatus('pending')
    setAddMessage('')

    try {
      await addItem(product.id, quantity)
      setAddStatus('success')
      setAddMessage(`${quantity} item berhasil ditambahkan ke keranjang.`)
    } catch (error) {
      setAddStatus('error')
      setAddMessage(error.message)
    }
  }

  async function handleDelete() {
    if (!window.confirm('Hapus produk ini? Tindakan ini tidak bisa dibatalkan.')) {
      return
    }

    setDeleting(true)
    setAddStatus('idle')
    setAddMessage('')

    try {
      await deleteProduct(product.id)
      navigate('/')
    } catch (error) {
      setAddStatus('error')
      setAddMessage(error.message)
      setDeleting(false)
    }
  }

  const summary = reviewData.summary
  const hasSummary = reviewsStatus === 'ready' && summary && summary.total_reviews > 0
  const stock = Number(product?.stock) || 0
  const inStock = stock > 0
  const isAdding = addStatus === 'pending'

  return (
    <div className="page">
      <div className="container">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Beranda</Link>
          <span className="breadcrumb__separator" aria-hidden="true">
            /
          </span>
          <span>Produk</span>
          {productStatus === 'ready' && (
            <>
              <span className="breadcrumb__separator" aria-hidden="true">
                /
              </span>
              <span className="breadcrumb__current" aria-current="page">
                {product.name}
              </span>
            </>
          )}
        </nav>

        {productStatus === 'loading' && (
          <div className="product-detail" aria-busy="true">
            <div className="skeleton skeleton--detail-media" />
            <div className="product-detail__info">
              <div className="skeleton skeleton--title" />
              <div className="skeleton skeleton--line skeleton--short" />
              <div className="skeleton skeleton--price" />
              <div className="skeleton skeleton--line" />
              <div className="skeleton skeleton--line" />
              <span className="visually-hidden">Memuat detail produk…</span>
            </div>
          </div>
        )}

        {productStatus === 'error' && (
          <ErrorState
            title="Detail produk tidak dapat dimuat"
            description={productError}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        )}

        {productStatus === 'ready' && (
          <article className="product-detail">
            <div className="product-detail__media card">
              <ProductImage image={product.image} name={product.name} eager />
            </div>

            <div className="product-detail__info">
              <p className="eyebrow">Produk</p>
              <h1 className="product-detail__name">{product.name}</h1>

              <div className="product-detail__rating">
                {reviewsStatus === 'loading' && (
                  <span className="muted">Memuat rating…</span>
                )}
                {reviewsStatus === 'error' && (
                  <span className="muted">Rating tidak tersedia</span>
                )}
                {reviewsStatus === 'ready' &&
                  (hasSummary ? (
                    <StarRating value={summary.average_rating} total={summary.total_reviews} />
                  ) : (
                    <span className="muted">Belum ada ulasan</span>
                  ))}
              </div>

              <p className="product-detail__price">{formatRupiah(product.price)}</p>

              <p
                className={`product-detail__stock${
                  inStock ? '' : ' product-detail__stock--empty'
                }`}
              >
                Stok tersedia: <strong>{stock}</strong>
              </p>

              <p className="product-detail__description">
                {product.description?.trim() || 'Deskripsi belum tersedia.'}
              </p>

              <div className="buy-panel">
                <QuantityStepper
                  value={quantity}
                  onChange={setQuantity}
                  max={inStock ? stock : undefined}
                  disabled={!inStock || isAdding}
                  label="jumlah produk"
                />
                <button
                  className="btn btn--primary"
                  type="button"
                  onClick={handleAddToCart}
                  disabled={!inStock || isAdding}
                >
                  {isAdding ? 'Menambahkan…' : 'Masukkan ke keranjang'}
                </button>
                {user?.role === 'admin' && (
                  <button
                    className="btn btn--danger"
                    type="button"
                    onClick={handleDelete}
                    disabled={deleting}
                  >
                    {deleting ? 'Menghapus…' : 'Hapus produk'}
                  </button>
                )}
              </div>

              {!inStock && (
                <p className="notice notice--danger">Stok produk habis.</p>
              )}

              {addMessage && (
                <p
                  className={
                    addStatus === 'error'
                      ? 'notice notice--danger'
                      : 'notice'
                  }
                  role="status"
                >
                  {addMessage}
                </p>
              )}
            </div>
          </article>
        )}

        <section className="reviews" aria-labelledby="reviews-title">
          <div className="reviews__header">
            <h2 id="reviews-title">Ulasan</h2>
            {hasSummary && (
              <div className="reviews__summary">
                <StarRating
                  value={summary.average_rating}
                  total={summary.total_reviews}
                  showCount={false}
                />
                <span className="muted">
                  {summary.total_reviews} ulasan · rata-rata{' '}
                  {formatRating(summary.average_rating)} dari 5
                </span>
              </div>
            )}
          </div>

          <div className="reviews__layout">
            <div className="reviews__list-column">
              {reviewsStatus === 'loading' && (
                <p className="muted" role="status">
                  Memuat ulasan…
                </p>
              )}

              {reviewsStatus === 'error' && (
                <p className="notice notice--danger">
                  Review tidak dapat dimuat saat ini.
                </p>
              )}

              {reviewsStatus === 'ready' && reviewData.reviews.length === 0 && (
                <p className="muted">Belum ada review.</p>
              )}

              {reviewsStatus === 'ready' && reviewData.reviews.length > 0 && (
                <ul className="review-list">
                  {reviewData.reviews.map((review) => (
                    <li key={review.id} className="review card">
                      <div className="review__meta">
                        <span className="review__author">User {review.user_id}</span>
                        <span className="review__date">{formatDate(review.created_at)}</span>
                      </div>
                      <StarRating value={review.rating} showCount={false} />
                      <p className="review__comment">
                        {review.comment?.trim() || 'Tanpa komentar.'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {productStatus === 'ready' && (
              <ReviewForm
                productId={product.id}
                onSuccess={() => setReviewsKey((key) => key + 1)}
              />
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
