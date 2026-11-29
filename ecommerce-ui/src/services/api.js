/**
 * Satu base URL untuk seluruh API: frontend hanya berbicara dengan API Gateway.
 * Service individual tidak lagi dipanggil langsung dari browser.
 */
const env = import.meta.env

export const API_BASE_URL = (env.VITE_API_URL ?? 'http://localhost:8080').replace(/\/+$/, '')

export const API_BASE = {
  gateway: API_BASE_URL,
}

export const ENDPOINTS = {
  catalog: () => `${API_BASE_URL}/catalog`,
  products: () => `${API_BASE_URL}/products`,
  product: (id) => `${API_BASE_URL}/products/${id}`,
  cart: (userId) => `${API_BASE_URL}/carts/${userId}`,
  cartItems: () => `${API_BASE_URL}/carts`,
  cartItem: (itemId) => `${API_BASE_URL}/carts/items/${itemId}`,
  reviewsByProduct: (productId) => `${API_BASE_URL}/reviews/product/${productId}`,
  reviews: () => `${API_BASE_URL}/reviews`,
  orders: () => `${API_BASE_URL}/orders`,
  ordersByUser: (userId, status) =>
    `${API_BASE_URL}/orders/user/${userId}${status ? `?status=${status}` : ''}`,
  order: (id) => `${API_BASE_URL}/orders/${id}`,
  payOrder: (id) => `${API_BASE_URL}/orders/${id}/pay`,
}

export class ApiError extends Error {
  constructor(message, status = 0, body = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

/**
 * Memanggil API dan mengembalikan body JSON.
 * Pesan error backend dipakai bila tersedia agar UI dapat menampilkannya.
 */
export async function request(url, options = {}) {
  let response

  try {
    response = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options,
    })
  } catch {
    throw new ApiError(
      'Tidak dapat menghubungi layanan. Pastikan backend berjalan dan CORS mengizinkan origin ini.',
    )
  }

  let body = null
  try {
    body = await response.json()
  } catch {
    // Respons tanpa body JSON (misalnya 204).
  }

  if (!response.ok) {
    throw new ApiError(
      body?.message ?? `Permintaan gagal (HTTP ${response.status})`,
      response.status,
      body,
    )
  }

  return body
}

export async function getProducts() {
  const body = await request(ENDPOINTS.products())
  return body?.data ?? []
}

/**
 * Katalog teragregasi dari gateway: produk + rating dalam satu request.
 * Rating `null` berarti review-service tidak dapat dihubungi.
 */
export async function getCatalog() {
  const body = await request(ENDPOINTS.catalog())
  const list = Array.isArray(body?.data) ? body.data : []

  const products = []
  const ratings = {}

  for (const item of list) {
    const { rating, ...product } = item
    products.push(product)
    ratings[product.id] = rating
      ? { status: 'ready', summary: rating }
      : { status: 'error', summary: null }
  }

  return { products, ratings }
}

export async function getProduct(id) {
  const body = await request(ENDPOINTS.product(id))
  return body?.data ?? null
}

export async function getProductReviews(productId) {
  const body = await request(ENDPOINTS.reviewsByProduct(productId))
  return {
    summary: body?.data?.summary ?? { average_rating: 0, total_reviews: 0 },
    reviews: body?.data?.reviews ?? [],
  }
}

export async function getCart(userId) {
  const body = await request(ENDPOINTS.cart(userId))
  const data = body?.data ?? {}

  return {
    items: Array.isArray(data.items) ? data.items : [],
    total_quantity: Number(data.total_quantity) || 0,
  }
}

export async function addCartItem({ userId, productId, quantity = 1 }) {
  return request(ENDPOINTS.cartItems(), {
    method: 'POST',
    body: JSON.stringify({
      user_id: userId,
      product_id: productId,
      quantity,
    }),
  })
}

export async function updateCartItem(itemId, quantity) {
  return request(ENDPOINTS.cartItem(itemId), {
    method: 'PUT',
    body: JSON.stringify({ quantity }),
  })
}

export async function removeCartItem(itemId) {
  return request(ENDPOINTS.cartItem(itemId), { method: 'DELETE' })
}

export async function clearCart(userId) {
  return request(ENDPOINTS.cart(userId), { method: 'DELETE' })
}

export async function createReview({ productId, userId, rating, comment }) {
  return request(ENDPOINTS.reviews(), {
    method: 'POST',
    body: JSON.stringify({
      product_id: productId,
      user_id: userId,
      rating,
      comment,
    }),
  })
}

/** Checkout seluruh isi keranjang user menjadi satu pesanan. */
export async function checkoutOrder(userId) {
  const body = await request(ENDPOINTS.orders(), {
    method: 'POST',
    body: JSON.stringify({ user_id: userId }),
  })
  return body?.data ?? null
}

/** Daftar pesanan milik user, terbaru di atas; `status` opsional (PENDING/PAID). */
export async function getOrders(userId, status) {
  const body = await request(ENDPOINTS.ordersByUser(userId, status))
  return Array.isArray(body?.data) ? body.data : []
}

export async function getOrder(id) {
  const body = await request(ENDPOINTS.order(id))
  return body?.data ?? null
}

/** Membayar pesanan PENDING; order-service membalas 409 bila status sudah PAID. */
export async function payOrder(id) {
  const body = await request(ENDPOINTS.payOrder(id), { method: 'PATCH' })
  return body?.data ?? null
}
