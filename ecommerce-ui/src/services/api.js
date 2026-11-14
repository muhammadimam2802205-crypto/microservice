/**
 * Base URL setiap microservice. Frontend memanggil service secara langsung,
 * tanpa API Gateway. Nilai dapat dioverride lewat variabel environment Vite.
 */
const env = import.meta.env

export const API_BASE = {
  products: env.VITE_PRODUCT_API_URL ?? 'http://localhost:3000',
  carts: env.VITE_CART_API_URL ?? 'http://localhost:3001',
  reviews: env.VITE_REVIEW_API_URL ?? 'http://localhost:3002',
}

export const ENDPOINTS = {
  products: () => `${API_BASE.products}/products`,
  product: (id) => `${API_BASE.products}/products/${id}`,
  cart: (userId) => `${API_BASE.carts}/carts/${userId}`,
  cartItems: () => `${API_BASE.carts}/carts`,
  cartItem: (itemId) => `${API_BASE.carts}/carts/items/${itemId}`,
  reviewsByProduct: (productId) => `${API_BASE.reviews}/reviews/product/${productId}`,
  reviews: () => `${API_BASE.reviews}/reviews`,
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
