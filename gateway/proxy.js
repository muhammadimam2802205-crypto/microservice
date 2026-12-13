// proxy.js
// Meneruskan request ke satu service, dengan batas waktu dan jawaban error yang rapi.
import { Router } from 'express'
import { createProxyMiddleware } from 'http-proxy-middleware'
import { config } from './config.js'
import { CircuitOpenError, UpstreamError, sendFailure } from './failures.js'
import { upstreams } from './upstream.js'

// Prefix dicocokkan per segmen, supaya '/products' tidak ikut menangkap '/products-lain'.
function matchesPrefix(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

export function serviceProxy({ path, service, forwardIdentity, log = () => {} }) {
  const { name, url } = config.services[service]
  const { breaker } = upstreams[service]

  // Mencatat hasil request ke breaker. Hanya yang pertama dihitung.
  function settle(req, ok) {
    if (req.circuitSettled) return
    req.circuitSettled = true
    if (ok) breaker.recordSuccess()
    else breaker.recordFailure()
  }

  // Pintu masuk: kalau circuit sedang terbuka, tolak sebelum menyentuh service.
  function guard(req, res, next) {
    if (!matchesPrefix(req.path, path)) return next()

    if (!breaker.tryAcquire()) {
      return sendFailure(res, new CircuitOpenError(name, breaker.snapshot().retryAfterMs))
    }

    // Client memutus koneksi sebelum ada hasil: kembalikan jatah percobaan.
    res.on('close', () => {
      if (!req.circuitSettled) breaker.release()
    })

    next()
  }

  const proxy = createProxyMiddleware({
    target: url,
    changeOrigin: true,
    xfwd: true,
    pathFilter: (pathname) => matchesPrefix(pathname, path),
    proxyTimeout: config.proxyTimeoutMs, // batas diam menunggu jawaban dari service
    on: {
      proxyReq: forwardIdentity,
      // Service menjawab. Status 5xx dihitung gagal, selain itu dianggap sehat.
      proxyRes: (proxyRes, req) => settle(req, proxyRes.statusCode < 500),
      error: (error, req, res) => {
        // Saat timeout, http-proxy memutus koneksi sehingga errornya ECONNRESET.
        // Bedakan dari reset sungguhan lewat lamanya menunggu.
        const waited = Date.now() - (req.startedAt ?? Date.now())
        const timeoutByCode = error.code === 'ETIMEDOUT' || error.code === 'ESOCKETTIMEDOUT'
        const timeoutByWait = error.code === 'ECONNRESET' && waited >= config.proxyTimeoutMs - 50
        const timeout = timeoutByCode || timeoutByWait

        const failure = new UpstreamError(`${name} ${error.code ?? error.message}`, {
          service: name,
          code: timeout ? 'TIMEOUT' : 'NETWORK',
        })

        log('error', 'proxy gagal', {
          service: name,
          method: req.method,
          path: (req.originalUrl || req.url || '').split('?')[0],
          status: timeoutByCode || timeoutByWait ? 504 : 502,
          error: error.message,
          code: error.code ?? null,
        })

        settle(req, false)
        sendFailure(res, failure)
      },
    },
  })

  const router = Router()

  // Catat waktu masuk, supaya error koneksi bisa dibedakan timeout atau reset.
  // Router ini dipasang di root, jadi req.url masih membawa prefix aslinya.
  router.use((req, res, next) => {
    if (!matchesPrefix(req.path, path)) return next()
    req.startedAt = Date.now()
    next()
  })

  router.use(guard)
  router.use(proxy)
  return router
}
