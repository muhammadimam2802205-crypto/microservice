import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import HomeBanner from '../components/product/HomeBanner'
import CategoryBar from '../components/product/CategoryBar'
import ProductGrid from '../components/product/ProductGrid'
import SkeletonCard from '../components/common/SkeletonCard'
import EmptyState from '../components/common/EmptyState'
import ErrorState from '../components/common/ErrorState'
import { getProducts, getProductReviews } from '../services/api'

const SKELETON_COUNT = 8

export default function HomePage() {
  const location = useLocation()
  const [products, setProducts] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [ratings, setRatings] = useState({})
  const [ratingsLoading, setRatingsLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (location.hash !== '#produk') return undefined

    const timer = window.setTimeout(() => {
      document.getElementById('produk')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }, 0)

    return () => window.clearTimeout(timer)
  }, [location.hash])

  useEffect(() => {
    let ignore = false

    async function load() {
      setStatus('loading')
      setError(null)
      setRatings({})
      setRatingsLoading(true)

      try {
        const list = await getProducts()
        if (ignore) return

        setProducts(list)
        setStatus('ready')

        // Rating diambil dari review-service; kegagalan satu produk tidak
        // menggagalkan seluruh halaman.
        const results = await Promise.allSettled(
          list.map((product) => getProductReviews(product.id)),
        )
        if (ignore) return

        const nextRatings = {}
        results.forEach((result, index) => {
          nextRatings[list[index].id] =
            result.status === 'fulfilled'
              ? { status: 'ready', summary: result.value.summary }
              : { status: 'error', summary: null }
        })

        setRatings(nextRatings)
        setRatingsLoading(false)
      } catch (requestError) {
        if (ignore) return
        setStatus('error')
        setError(requestError.message)
        setRatingsLoading(false)
      }
    }

    load()

    return () => {
      ignore = true
    }
  }, [reloadKey])

  return (
    <div className="page">
      <div className="container">
        <HomeBanner />

        <section id="produk" className="catalog" aria-labelledby="catalog-title">
          <div className="catalog__header">
            <div className="catalog__heading">
              <p className="eyebrow">Katalog</p>
              <h2 id="catalog-title">Semua Produk</h2>
              <p className="catalog__subtitle">
                Pilihan elektronik untuk kerja, hiburan, dan mobilitas harian.
              </p>
            </div>
            {status === 'ready' && (
              <span className="catalog__count">{products.length} produk</span>
            )}
          </div>

          <CategoryBar count={status === 'ready' ? products.length : undefined} />

          {status === 'loading' && (
            <div className="product-grid" aria-hidden="true">
              {Array.from({ length: SKELETON_COUNT }, (_, index) => (
                <SkeletonCard key={index} />
              ))}
            </div>
          )}

          {status === 'error' && (
            <ErrorState
              title="Gagal memuat produk"
              description={error}
              onRetry={() => setReloadKey((key) => key + 1)}
            />
          )}

          {status === 'ready' && products.length === 0 && (
            <EmptyState
              title="Belum ada produk"
              description="Product-service belum mengembalikan data produk."
            />
          )}

          {status === 'ready' && products.length > 0 && (
            <ProductGrid
              products={products}
              ratings={ratings}
              ratingsLoading={ratingsLoading}
            />
          )}
        </section>
      </div>
    </div>
  )
}
