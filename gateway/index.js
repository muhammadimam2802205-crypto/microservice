import cors from 'cors'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { createProxyMiddleware, fixRequestBody } from 'http-proxy-middleware'
import { authenticate, login, rejectUnauthenticated } from './auth.js'
import { authorize } from './policy.js'

/**
 * API Gateway satu pintu masuk untuk seluruh microservices e-commerce.
 *
 * Tanggung jawab gateway hanya dua: meneruskan request (reverse proxy) dan
 * menggabungkan data presentasi di `GET /catalog`. Aturan bisnis tetap berada
 * di service masing-masing.
 */

const PORT = Number(process.env.PORT) || 8080
const NODE_ENV = process.env.NODE_ENV || 'development'
const UPSTREAM_TIMEOUT = clamp(
  Number(process.env.UPSTREAM_TIMEOUT) || 5000,
  1000,
  30000,
)

const SERVICES = {
  products: {
    name: 'Product service',
    url: normalizeBaseUrl(process.env.PRODUCT_URL, 'http://localhost:3000'),
    prefix: '/products',
  },
  carts: {
    name: 'Cart service',
    url: normalizeBaseUrl(process.env.CART_URL, 'http://localhost:3001'),
    prefix: '/carts',
  },
  reviews: {
    name: 'Review service',
    url: normalizeBaseUrl(process.env.REVIEW_URL, 'http://localhost:3002'),
    prefix: '/reviews',
  },
  orders: {
    name: 'Order service',
    url: normalizeBaseUrl(process.env.ORDER_URL, 'http://localhost:3003'),
    prefix: '/orders',
  },
}

const DEFAULT_CORS_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]

const LOCAL_ORIGIN_PATTERN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/

const app = express()

app.disable('x-powered-by')

// ---------------------------------------------------------------------------
// Logging
// ---------------------------------------------------------------------------

function log(level, message, fields = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...fields,
  }

  const line = JSON.stringify(entry)

  if (level === 'error') {
    console.error(line)
  } else if (level === 'warn') {
    console.warn(line)
  } else {
    console.log(line)
  }
}

// Catat setiap request tanpa membocorkan query string (bisa memuat token).
app.use((req, res, next) => {
  const startedAt = process.hrtime.bigint()

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6

    log('info', 'request', {
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status: res.statusCode,
      duration_ms: Number(durationMs.toFixed(1)),
    })
  })

  next()
})

// ---------------------------------------------------------------------------
// CORS terpusat
// ---------------------------------------------------------------------------

const corsConfig = buildCorsConfig()

app.use(cors(corsConfig))

// Beberapa client (misalnya .NET/PowerShell) mengirim Expect: 100-continue.
// Header itu membuat http-proxy melewati event proxyReq, sehingga identitas
// tidak sempat diisi dan body hasil parsing tidak dikirim ulang. Buang saja;
// body tetap dikirim seperti biasa.
app.use((req, res, next) => {
  delete req.headers.expect
  next()
})

// Preflight dari origin yang tidak diizinkan tidak boleh diteruskan ke service.
// Origin yang diizinkan sudah dijawab `cors` sebelum mencapai handler ini.
app.use((req, res, next) => {
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204)
  }

  return next()
})

// ---------------------------------------------------------------------------
// Health check gateway (tidak bergantung service lain)
// ---------------------------------------------------------------------------

app.get('/health', (_req, res) => {
  res.json({
    status: 'OK',
    service: 'API Gateway',
  })
})

// Pemeriksaan dependency terpisah agar /health tetap ringan dan mandiri.
app.get('/health/dependencies', async (_req, res) => {
  const checks = await Promise.all([
    probe(`${SERVICES.products.url}/healt`, SERVICES.products.name),
    probe(`${SERVICES.carts.url}/carts/1`, SERVICES.carts.name),
    probe(`${SERVICES.reviews.url}/health`, SERVICES.reviews.name),
    probe(`${SERVICES.orders.url}/health`, SERVICES.orders.name),
  ])

  const dependencies = Object.fromEntries(
    checks.map((check) => [
      check.service,
      { status: check.ok ? 'up' : 'down', http_status: check.status },
    ]),
  )

  const healthy = checks.every((check) => check.ok)

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'OK' : 'DEGRADED',
    service: 'API Gateway',
    dependencies,
  })
})

// ---------------------------------------------------------------------------
// Aggregation: GET /catalog
// ---------------------------------------------------------------------------

app.get('/catalog', async (_req, res) => {
  try {
    const productsBody = await fetchJson(
      `${SERVICES.products.url}/products`,
      SERVICES.products.name,
    )

    if (!Array.isArray(productsBody?.data)) {
      throw new UpstreamError(
        `${SERVICES.products.name} mengembalikan respons yang tidak sesuai kontrak`,
        502,
      )
    }

    // Review diambil paralel; kegagalan satu produk tidak menggagalkan katalog.
    const data = await Promise.all(
      productsBody.data.map(async (product) => {
        let rating = null

        try {
          const reviewBody = await fetchJson(
            `${SERVICES.reviews.url}/reviews/product/${encodeURIComponent(product.id)}`,
            SERVICES.reviews.name,
          )
          const summary = reviewBody?.data?.summary

          if (summary) {
            rating = {
              average_rating: toNumber(summary.average_rating),
              total_reviews: toNumber(summary.total_reviews),
            }
          }
        } catch (error) {
          log('warn', 'review tidak tersedia untuk produk', {
            product_id: product.id,
            error: error.message,
          })
        }

        return {
          ...product,
          rating,
        }
      }),
    )

    res.json({
      message: 'Berhasil mengambil katalog',
      data,
    })
  } catch (error) {
    if (error instanceof UpstreamError) {
      log('error', 'gagal mengambil katalog', {
        status: error.status,
        error: error.message,
      })

      return res.status(error.status).json({ message: error.message })
    }

    log('error', 'gagal mengambil katalog', { error: error.message })

    return res.status(502).json({
      message: 'Gagal mengambil katalog dari service terkait',
    })
  }
})

// ---------------------------------------------------------------------------
// Autentikasi & otorisasi
// ---------------------------------------------------------------------------

// Login dijawab gateway sendiri. Pembatas dipasang sebelum body parser dan
// handler login agar percobaan yang melebihi batas tidak sempat menghitung hash.
const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: Number(process.env.LOGIN_LIMIT ?? 10),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Terlalu banyak percobaan login, coba lagi sebentar lagi' },
})

app.post('/auth/login', loginLimiter, express.json(), login)

app.get('/auth/me', authenticate, (req, res) => {
  if (!req.user) return rejectUnauthenticated(req, res)
  res.json({ message: 'Berhasil mengambil profil', data: req.user })
})

// Semua request lainnya: baca token, lalu periksa aturan akses.
app.use(authenticate)
app.use(authorize)

// ---------------------------------------------------------------------------
// Reverse proxy
// ---------------------------------------------------------------------------

// Sebelum diteruskan, buang header identitas dari client, lalu isi dengan
// identitas yang sudah diverifikasi gateway.
function forwardIdentity(proxyReq, req) {
  proxyReq.removeHeader('authorization')
  proxyReq.removeHeader('x-user-id')
  proxyReq.removeHeader('x-user-role')

  if (req.user) {
    proxyReq.setHeader('X-User-Id', String(req.user.id))
    proxyReq.setHeader('X-User-Role', req.user.role)
  }

  // Kalau body sudah dibaca gateway (aturan ownerInBody), kirim ulang ke service.
  fixRequestBody(proxyReq, req)
}

// Dipasang di root + pathFilter agar prefix path tidak terpotong.
for (const service of Object.values(SERVICES)) {
  app.use(
    createProxyMiddleware({
      target: service.url,
      changeOrigin: true,
      xfwd: true,
      proxyTimeout: UPSTREAM_TIMEOUT + 2000,
      pathFilter: (pathname) =>
        pathname === service.prefix ||
        pathname.startsWith(`${service.prefix}/`),
      on: {
        proxyReq: (proxyReq, req, res) => {
          forwardIdentity(proxyReq, req)

          const timer = setTimeout(() => {
            if (res.headersSent) {
              res.destroy?.()
              return
            }

            log('error', 'proxy timeout', {
              service: service.name,
              method: req.method,
              path: (req.originalUrl || req.url || '').split('?')[0],
              status: 504,
            })

            sendJson(res, 504, {
              message: `${service.name} tidak merespons dalam ${UPSTREAM_TIMEOUT} ms`,
            })
            proxyReq.destroy()
          }, UPSTREAM_TIMEOUT)

          timer.unref?.()

          const clear = () => clearTimeout(timer)
          res.once('finish', clear)
          res.once('close', clear)
          proxyReq.once('close', clear)
        },
        error: (error, req, res) => {
          if (res.headersSent) {
            return res.writableEnded ? undefined : res.end()
          }

          const { status, message } = classifyProxyError(error, service.name)

          log('error', 'proxy gagal', {
            service: service.name,
            method: req.method,
            path: (req.originalUrl || req.url || '').split('?')[0],
            status,
            error: error.message,
            code: error.code ?? null,
          })

          sendJson(res, status, { message })
        },
      },
    }),
  )
}

// ---------------------------------------------------------------------------
// 404 & fallback error
// ---------------------------------------------------------------------------

app.use((req, res) => {
  res.status(404).json({
    message: 'Endpoint tidak ditemukan',
  })
})

app.use((error, req, res, _next) => {
  log('error', 'error tidak tertangani', {
    method: req.method,
    path: (req.originalUrl || req.url || '').split('?')[0],
    error: error.message,
  })

  if (res.headersSent) {
    return res.end()
  }

  return res.status(500).json({
    message: 'Terjadi kesalahan pada API Gateway',
  })
})

// ---------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------

const server = app.listen(PORT, () => {
  log('info', 'API Gateway berjalan', {
    port: PORT,
    environment: NODE_ENV,
    upstream_timeout_ms: UPSTREAM_TIMEOUT,
    services: Object.fromEntries(
      Object.entries(SERVICES).map(([key, service]) => [
        key,
        { url: service.url, prefix: service.prefix },
      ]),
    ),
  })
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    log('error', `Port ${PORT} sudah dipakai`, { error: error.message })
  } else {
    log('error', 'API Gateway gagal berjalan', { error: error.message })
  }

  process.exit(1)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    log('info', 'API Gateway berhenti', { signal })

    server.close(() => process.exit(0))

    // Jangan menggantung selamanya bila koneksi keep-alive masih terbuka.
    setTimeout(() => process.exit(0), 5000).unref()
  })
}

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

class UpstreamError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'UpstreamError'
    this.status = status
  }
}

async function fetchJson(url, serviceName) {
  let response

  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT),
    })
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw new UpstreamError(
        `${serviceName} tidak merespons dalam ${UPSTREAM_TIMEOUT} ms`,
        504,
      )
    }

    throw new UpstreamError(`${serviceName} tidak dapat dihubungi`, 503)
  }

  const text = await response.text()
  let body = null

  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      throw new UpstreamError(
        `${serviceName} mengembalikan respons yang tidak valid`,
        502,
      )
    }
  }

  if (!response.ok) {
    throw new UpstreamError(
      `${serviceName} membalas HTTP ${response.status}`,
      502,
    )
  }

  return body
}

async function probe(url, serviceName) {
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT),
    })

    // 404 tetap berarti service hidup dan bisa dihubungi.
    return {
      service: serviceName,
      ok: response.status < 500,
      status: response.status,
    }
  } catch {
    return { service: serviceName, ok: false, status: 0 }
  }
}

function classifyProxyError(error, serviceName) {
  const code = error?.code

  if (code === 'ETIMEDOUT' || code === 'ESOCKETTIMEDOUT') {
    return {
      status: 504,
      message: `${serviceName} tidak merespons dalam batas waktu`,
    }
  }

  if (code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
    return {
      status: 503,
      message: `${serviceName} tidak dapat dihubungi, coba lagi nanti`,
    }
  }

  return {
    status: 502,
    message: `${serviceName} mengalami gangguan saat meneruskan request`,
  }
}

function sendJson(res, status, body) {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    return res.status(status).json(body)
  }

  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  return res.end(JSON.stringify(body))
}

function buildCorsConfig() {
  const raw = process.env.CORS_ORIGIN ?? DEFAULT_CORS_ORIGINS.join(',')
  const allowedOrigins = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)

  const allowAll = allowedOrigins.includes('*')
  const isProduction = NODE_ENV === 'production'

  function isAllowed(origin) {
    if (!origin) return true
    if (allowAll) return true
    if (allowedOrigins.includes(origin)) return true

    // Port Vite bisa bergeser saat development; origin lain tetap ditolak.
    return !isProduction && LOCAL_ORIGIN_PATTERN.test(origin)
  }

  return {
    origin(origin, callback) {
      // Origin yang tidak diizinkan tetap diproses tanpa header CORS,
      // sehingga browser yang memblokir dan curl tetap bisa dipakai.
      callback(null, isAllowed(origin) ? origin || true : false)
    },
    credentials: !allowAll,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Accept',
      'Authorization',
      'Content-Type',
      'Origin',
      'X-Requested-With',
    ],
    maxAge: 3600,
  }
}

function normalizeBaseUrl(value, fallback) {
  return (value || fallback).replace(/\/+$/, '')
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

function toNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}
