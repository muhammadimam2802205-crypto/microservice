import cors from 'cors'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { fixRequestBody } from 'http-proxy-middleware'
import { authenticate, login, rejectUnauthenticated } from './auth.js'
import { catalog } from './catalog.js'
import { config } from './config.js'
import { sendFailure } from './failures.js'
import { authorize } from './policy.js'
import { serviceProxy } from './proxy.js'
import { upstreams } from './upstream.js'

/**
 * API Gateway satu pintu masuk untuk seluruh microservices e-commerce.
 *
 * Tanggung jawab gateway hanya dua: meneruskan request (reverse proxy) dan
 * menggabungkan data presentasi di `GET /catalog`. Aturan bisnis tetap berada
 * di service masing-masing.
 *
 * Empat pola resilience dipasang berlapis, dari dalam ke luar:
 * timeout -> circuit breaker -> retry -> fallback.
 */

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
    probe(`${config.services.product.url}/healt`, config.services.product.name),
    probe(`${config.services.cart.url}/carts/1`, config.services.cart.name),
    probe(`${config.services.review.url}/health`, config.services.review.name),
    probe(`${config.services.order.url}/health`, config.services.order.name),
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
// Circuit breaker: keadaan semua breaker, khusus admin (aturannya di policy.js)
// ---------------------------------------------------------------------------

app.get('/health/circuits', (_req, res) => {
  res.json({
    message: 'Berhasil',
    data: Object.values(upstreams).map((upstream) => upstream.breaker.snapshot()),
  })
})

// ---------------------------------------------------------------------------
// Aggregation: GET /catalog
// ---------------------------------------------------------------------------

// Endpoint gabungan yang dikerjakan gateway sendiri.
app.use(catalog)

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

// Path di sebelah kiri diteruskan ke service di sebelah kanan (lihat config.js).
const routes = {
  '/products': 'product',
  '/carts': 'cart',
  '/reviews': 'review',
  '/orders': 'order',
}

for (const [path, service] of Object.entries(routes)) {
  app.use(serviceProxy({ path, service, forwardIdentity, log }))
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
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Body request harus berupa JSON yang valid' })
  }

  logFailure(error, req)
  if (sendFailure(res, error)) return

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

const server = app.listen(config.port, () => {
  log('info', 'API Gateway berjalan', {
    port: config.port,
    environment: config.environment,
    proxy_timeout_ms: config.proxyTimeoutMs,
    upstream_timeout_ms: config.upstreamTimeoutMs,
    request_budget_ms: config.budgetMs,
    retries: config.retries,
    breaker_threshold: config.breakerThreshold,
    breaker_reset_ms: config.breakerResetMs,
    services: Object.fromEntries(
      Object.entries(config.services).map(([key, service]) => [
        key,
        { url: service.url, prefix: service.prefix },
      ]),
    ),
  })
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    log('error', `Port ${config.port} sudah dipakai`, { error: error.message })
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

function logFailure(error, req) {
  if (error.name === 'CircuitOpenError') {
    log('warn', 'circuit breaker menolak request', {
      service: error.service,
      method: req.method,
      path: (req.originalUrl || req.url || '').split('?')[0],
      retry_after_ms: Math.round(error.retryAfterMs),
    })
  } else if (error.name === 'UpstreamError') {
    log('warn', 'upstream gagal', {
      service: error.service,
      code: error.code,
      status: error.status,
      method: req.method,
      path: (req.originalUrl || req.url || '').split('?')[0],
      error: error.message,
    })
  }
}

async function probe(url, serviceName) {
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(Math.max(config.upstreamTimeoutMs, 1000)),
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

function buildCorsConfig() {
  const defaults = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
  ]

  const raw = process.env.CORS_ORIGIN ?? defaults.join(',')
  const allowedOrigins = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)

  const allowAll = allowedOrigins.includes('*')
  const isProduction = config.environment === 'production'
  const localOriginPattern = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/

  function isAllowed(origin) {
    if (!origin) return true
    if (allowAll) return true
    if (allowedOrigins.includes(origin)) return true

    // Port Vite bisa bergeser saat development; origin lain tetap ditolak.
    return !isProduction && localOriginPattern.test(origin)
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
