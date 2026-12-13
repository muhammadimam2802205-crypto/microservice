// config.js
// Semua angka pengaturan ada di satu tempat, dan bisa diubah lewat environment variable.

function number(name, fallback) {
  const raw = process.env[name]
  if (raw === undefined || raw === '') return fallback
  const value = Number(raw)
  return Number.isFinite(value) ? value : fallback
}

function url(name, fallback) {
  return (process.env[name] ?? fallback).replace(/\/+$/, '')
}

export const config = {
  port: number('PORT', 8080),
  environment: process.env.NODE_ENV ?? 'development',

  // Alamat service. Kuncinya dipakai oleh proxy, breaker, dan pesan error.
  // `prefix` adalah path milik service tersebut di gateway.
  services: {
    product: {
      name: 'product-service',
      url: url('PRODUCT_URL', 'http://localhost:3000'),
      prefix: '/products',
    },
    cart: {
      name: 'cart-service',
      url: url('CART_URL', 'http://localhost:3001'),
      prefix: '/carts',
    },
    review: {
      name: 'review-service',
      url: url('REVIEW_URL', 'http://localhost:3002'),
      prefix: '/reviews',
    },
    order: {
      name: 'order-service',
      url: url('ORDER_URL', 'http://localhost:3003'),
      prefix: '/orders',
    },
  },

  // Batas diam saat request diteruskan apa adanya oleh proxy (ms).
  proxyTimeoutMs: number('PROXY_TIMEOUT_MS', 3000),

  // Pemanggilan yang dilakukan gateway sendiri, misalnya untuk /catalog.
  upstreamTimeoutMs: number('UPSTREAM_TIMEOUT_MS', 800), // batas satu percobaan
  retries: number('UPSTREAM_RETRIES', 2), // percobaan ulang, di luar percobaan pertama
  retryBaseMs: number('RETRY_BASE_MS', 100),
  retryCapMs: number('RETRY_CAP_MS', 1000),
  budgetMs: number('REQUEST_BUDGET_MS', 2500), // batas total semua percobaan

  // Circuit breaker.
  breakerThreshold: number('BREAKER_THRESHOLD', 5), // gagal berturut-turut sebelum terbuka
  breakerResetMs: number('BREAKER_RESET_MS', 10000), // lama terbuka sebelum mencoba lagi

  // Data cadangan boleh dipakai selama umurnya belum melewati batas ini.
  staleMaxMs: number('STALE_MAX_MS', 10 * 60 * 1000),
}
