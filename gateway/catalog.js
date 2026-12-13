// catalog.js
// Endpoint gabungan: daftar produk beserta ringkasan rating-nya.
// Penggabungan yang tadinya dikerjakan browser (satu panggilan per produk)
// sekarang dikerjakan gateway, tempat timeout, retry, dan fallback bisa dipasang.
import { Router } from 'express'
import { config } from './config.js'
import { UpstreamError } from './failures.js'
import { upstreams } from './upstream.js'

export const catalog = Router()

// Salinan terakhir daftar produk yang berhasil diambil. Dipakai kalau product-service gagal.
const lastGood = { products: null, savedAt: 0 }

async function loadProducts() {
  try {
    const { data } = await upstreams.product.get('/products')

    if (!Array.isArray(data)) {
      throw new UpstreamError(`${config.services.product.name} mengembalikan respons yang tidak sesuai kontrak`, {
        service: config.services.product.name,
        status: 502,
        code: 'HTTP',
      })
    }

    lastGood.products = data
    lastGood.savedAt = Date.now()
    return { products: data, stale: false }
  } catch (error) {
    const fresh = Date.now() - lastGood.savedAt <= config.staleMaxMs
    if (lastGood.products && fresh) return { products: lastGood.products, stale: true }
    throw error
  }
}

// Rating bersifat tambahan. Kalau gagal, produknya tetap tampil tanpa rating.
async function loadRating(product) {
  try {
    const { data } = await upstreams.review.get(`/reviews/product/${product.id}`)
    return { ...product, rating: data?.summary ?? null }
  } catch {
    return { ...product, rating: null }
  }
}

catalog.get('/catalog', async (req, res) => {
  const { products, stale } = await loadProducts()
  const data = await Promise.all(products.map(loadRating))

  const degraded = data.some((product) => product.rating === null)
    ? [config.services.review.name]
    : []

  if (stale) res.set('X-Cache', 'stale')

  res.json({
    message: 'Berhasil mengambil katalog',
    data,
    meta: { stale, degraded },
  })
})
