// test/scenarios.test.js
// Uji skenario dengan gateway sungguhan sebagai proses anak, lengkap dengan stubs dan chaos.
// Setiap uji mendapat gateway baru, supaya keadaan breaker dan cadangan tidak terbawa.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, before, describe, it } from 'node:test'

import { createChaos } from '../tools/chaos.js'
import { startStubs } from '../tools/stubs.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const gatewayDir = path.dirname(here)

const PRODUCT_STUB = 4000
const REVIEW_STUB = 4002
const PRODUCT_CHAOS = 4100
const REVIEW_CHAOS = 4102

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

let productChaos
let reviewChaos
let stubs
let nextPort = 18180

before(async () => {
  stubs = startStubs({ productPort: PRODUCT_STUB, reviewPort: REVIEW_STUB })
  productChaos = createChaos({ target: `http://127.0.0.1:${PRODUCT_STUB}`, port: PRODUCT_CHAOS })
  reviewChaos = createChaos({ target: `http://127.0.0.1:${REVIEW_STUB}`, port: REVIEW_CHAOS })

  await Promise.all([productChaos.start(), reviewChaos.start()])
})

after(async () => {
  await productChaos.stop()
  await reviewChaos.stop()
  await stubs.stop()
})

async function waitFor(check, timeoutMs, message) {
  const deadline = Date.now() + timeoutMs

  while (Date.now() < deadline) {
    if (await check()) return
    await sleep(50)
  }

  throw new Error(message)
}

async function startGateway(overrides = {}) {
  const port = nextPort++
  const env = {
    ...process.env,
    PORT: String(port),
    NODE_ENV: 'test',
    JWT_SECRET: 'rahasia-uji-gateway',
    PRODUCT_URL: `http://127.0.0.1:${PRODUCT_CHAOS}`,
    REVIEW_URL: `http://127.0.0.1:${REVIEW_CHAOS}`,
    CART_URL: 'http://127.0.0.1:4199',
    ORDER_URL: 'http://127.0.0.1:4198',
    PROXY_TIMEOUT_MS: '500',
    UPSTREAM_TIMEOUT_MS: '400',
    UPSTREAM_RETRIES: '2',
    RETRY_BASE_MS: '20',
    RETRY_CAP_MS: '40',
    REQUEST_BUDGET_MS: '1200',
    BREAKER_THRESHOLD: '3',
    BREAKER_RESET_MS: '700',
    STALE_MAX_MS: '60000',
    LOGIN_LIMIT: '100',
    ...overrides,
  }

  const child = spawn(process.execPath, ['index.js'], {
    cwd: gatewayDir,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let stderr = ''
  child.stderr.on('data', (chunk) => {
    stderr += chunk
  })
  child.stdout.on('data', () => {})

  const base = `http://127.0.0.1:${port}`

  try {
    await waitFor(
      async () => {
        if (child.exitCode !== null) {
          throw new Error(`Gateway berhenti lebih awal:\n${stderr}`)
        }

        try {
          const response = await fetch(`${base}/health`)
          return response.ok
        } catch {
          return false
        }
      },
      8000,
      `Gateway tidak siap:\n${stderr}`,
    )
  } catch (error) {
    child.kill('SIGKILL')
    throw error
  }

  async function request(pathname, options = {}) {
    const response = await fetch(base + pathname, options)
    const text = await response.text()
    let body = null

    if (text) {
      try {
        body = JSON.parse(text)
      } catch {
        // Bukan JSON (misalnya 204).
      }
    }

    return { status: response.status, headers: response.headers, body, text }
  }

  async function login(username, password = 'rahasia123') {
    const response = await request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })

    assert.equal(response.status, 200, response.text)
    return response.body.data.token
  }

  async function stop() {
    // Proses yang dihentikan sinyal punya exitCode null tetapi signalCode terisi.
    const alive = () => child.exitCode === null && child.signalCode === null

    if (!alive()) return

    child.kill('SIGTERM')
    await Promise.race([once(child, 'exit'), sleep(2000)])

    if (alive()) {
      child.kill('SIGKILL')
      await Promise.race([once(child, 'exit'), sleep(2000)])
    }
  }

  return { port, request, get: (pathname) => request(pathname), login, stop }
}

describe('gateway dengan service sehat', () => {
  it('menggabungkan produk dan rating di /catalog', async (t) => {
    productChaos.set({ mode: 'ok' })
    reviewChaos.set({ mode: 'ok' })
    const gw = await startGateway()
    t.after(() => gw.stop())

    const res = await gw.get('/catalog')

    assert.equal(res.status, 200)
    assert.equal(res.body.data.length, 3)
    assert.deepEqual(res.body.meta, { stale: false, degraded: [] })
    assert.equal(res.body.data[0].rating.total_reviews, 2)
    assert.equal(res.headers.get('x-cache'), null)
  })
})

describe('retry', () => {
  it('menyelamatkan kegagalan sementara tanpa terlihat pengguna', async (t) => {
    productChaos.set({ mode: 'ok' })
    reviewChaos.set({ mode: 'failFirst', count: 2, status: 503 })
    const gw = await startGateway()
    t.after(() => gw.stop())

    const res = await gw.get('/catalog')

    assert.equal(res.status, 200)
    assert.ok(res.body.data.every((product) => product.rating !== null))
    // Tiga produk, ditambah dua pengulangan untuk dua request yang gagal.
    assert.equal(reviewChaos.hits(), 5)
  })

  it('tidak mengulang status 500', async (t) => {
    productChaos.set({ mode: 'ok' })
    reviewChaos.set({ mode: 'fail', status: 500 })
    const gw = await startGateway()
    t.after(() => gw.stop())

    const res = await gw.get('/catalog')

    assert.equal(res.status, 200)
    assert.deepEqual(res.body.meta.degraded, ['review-service'])
    assert.ok(res.body.data.every((product) => product.rating === null))
    // Satu percobaan per produk, tanpa pengulangan.
    assert.equal(reviewChaos.hits(), 3)
  })

  it('menghormati Retry-After dari service', async (t) => {
    productChaos.set({ mode: 'ok' })
    reviewChaos.set({ mode: 'failFirst', count: 1, status: 429, retryAfter: 1 })
    const gw = await startGateway()
    t.after(() => gw.stop())

    const startedAt = Date.now()
    const res = await gw.get('/catalog')
    const durationMs = Date.now() - startedAt

    assert.equal(res.status, 200)
    assert.ok(durationMs >= 1000, `hanya menunggu ${durationMs} ms`)
    assert.ok(res.body.data.some((product) => product.rating !== null))
  })
})

describe('circuit breaker', () => {
  it('membuka setelah gagal terus, lalu menolak tanpa menyentuh service', async (t) => {
    productChaos.set({ mode: 'ok' })
    reviewChaos.set({ mode: 'fail', status: 503 })
    const gw = await startGateway()
    t.after(() => gw.stop())

    const first = await gw.get('/catalog')
    assert.equal(first.status, 200)
    assert.deepEqual(first.body.meta.degraded, ['review-service'])

    const hits = reviewChaos.hits()
    assert.ok(hits > 0)

    const second = await gw.get('/catalog')
    assert.equal(second.status, 200)
    assert.equal(reviewChaos.hits(), hits) // service tidak disentuh lagi

    const token = await gw.login('admin')
    const circuits = await gw.request('/health/circuits', {
      headers: { Authorization: `Bearer ${token}` },
    })

    assert.equal(circuits.status, 200)

    const review = circuits.body.data.find((item) => item.name === 'review-service')
    assert.equal(review.state, 'open')
    assert.ok(review.retryAfterMs > 0)
  })

  it('menolak request proxy dengan 503 dan Retry-After', async (t) => {
    productChaos.set({ mode: 'drop' })
    reviewChaos.set({ mode: 'ok' })
    const gw = await startGateway()
    t.after(() => gw.stop())

    for (let i = 0; i < 3; i++) {
      assert.equal((await gw.get('/products/1')).status, 502)
    }

    const blocked = await gw.get('/products/1')
    assert.equal(blocked.status, 503)
    assert.match(blocked.body.message, /sedang tidak tersedia/)
    assert.ok(Number(blocked.headers.get('retry-after')) >= 1)

    const hits = productChaos.hits()
    assert.equal(hits, 3)

    for (let i = 0; i < 5; i++) await gw.get('/products/1')
    assert.equal(productChaos.hits(), hits) // service dilindungi dari kita sendiri
  })

  it('tidak membuka breaker karena jawaban 404', async (t) => {
    productChaos.set({ mode: 'ok' })
    reviewChaos.set({ mode: 'ok' })
    const gw = await startGateway()
    t.after(() => gw.stop())

    for (let i = 0; i < 8; i++) {
      assert.equal((await gw.get('/products/999')).status, 404)
    }

    assert.equal((await gw.get('/products/1')).status, 200)

    const token = await gw.login('admin')
    const circuits = await gw.request('/health/circuits', {
      headers: { Authorization: `Bearer ${token}` },
    })
    const product = circuits.body.data.find((item) => item.name === 'product-service')

    assert.equal(product.state, 'closed')
    assert.equal(product.failures, 0)
  })

  it('kembali tertutup setelah service pulih dan jeda lewat', async (t) => {
    productChaos.set({ mode: 'drop' })
    reviewChaos.set({ mode: 'ok' })
    const gw = await startGateway()
    t.after(() => gw.stop())

    for (let i = 0; i < 3; i++) {
      assert.equal((await gw.get('/products/1')).status, 502)
    }

    assert.equal((await gw.get('/products/1')).status, 503)

    productChaos.set({ mode: 'ok' })
    await sleep(800) // BREAKER_RESET_MS=700

    assert.equal((await gw.get('/products/1')).status, 200)
    assert.equal((await gw.get('/products/1')).status, 200)
  })

  it('hanya admin yang boleh melihat keadaan breaker', async (t) => {
    productChaos.set({ mode: 'ok' })
    reviewChaos.set({ mode: 'ok' })
    const gw = await startGateway()
    t.after(() => gw.stop())

    assert.equal((await gw.get('/health/circuits')).status, 401)

    const customer = await gw.login('budi')
    const forbidden = await gw.request('/health/circuits', {
      headers: { Authorization: `Bearer ${customer}` },
    })
    assert.equal(forbidden.status, 403)
  })
})

describe('timeout di proxy', () => {
  it('menjawab 504 ketika service diam', async (t) => {
    productChaos.set({ mode: 'slow', delayMs: 1500 })
    reviewChaos.set({ mode: 'ok' })
    const gw = await startGateway()
    t.after(() => gw.stop())

    const res = await gw.get('/products/1')

    assert.equal(res.status, 504)
    assert.match(res.body.message, /terlalu lama menjawab/)
  })

  it('menjawab 502 ketika koneksi diputus', async (t) => {
    productChaos.set({ mode: 'drop' })
    reviewChaos.set({ mode: 'ok' })
    const gw = await startGateway()
    t.after(() => gw.stop())

    const res = await gw.get('/products/1')

    assert.equal(res.status, 502)
    assert.match(res.body.message, /sedang bermasalah/)
  })
})

describe('fallback', () => {
  it('tetap menampilkan katalog dari data cadangan saat product-service mati', async (t) => {
    productChaos.set({ mode: 'ok' })
    reviewChaos.set({ mode: 'ok' })
    const gw = await startGateway()
    t.after(() => gw.stop())

    const fresh = await gw.get('/catalog')
    assert.equal(fresh.status, 200)
    assert.equal(fresh.headers.get('x-cache'), null)

    productChaos.set({ mode: 'drop' })

    const stale = await gw.get('/catalog')
    assert.equal(stale.status, 200)
    assert.equal(stale.body.meta.stale, true)
    assert.equal(stale.body.data.length, 3)
    assert.equal(stale.headers.get('x-cache'), 'stale')
  })

  it('membalas 502 kalau belum ada data cadangan', async (t) => {
    productChaos.set({ mode: 'drop' })
    reviewChaos.set({ mode: 'ok' })
    // Breaker tinggi supaya ketiga percobaan benar-benar dijalankan.
    const gw = await startGateway({ BREAKER_THRESHOLD: '10' })
    t.after(() => gw.stop())

    const res = await gw.get('/catalog')

    assert.equal(res.status, 502)
    assert.match(res.body.message, /product-service sedang bermasalah/)
  })

  it('menyatakan review-service terdegradasi tanpa menggagalkan katalog', async (t) => {
    productChaos.set({ mode: 'ok' })
    reviewChaos.set({ mode: 'fail', status: 503 })
    const gw = await startGateway()
    t.after(() => gw.stop())

    const res = await gw.get('/catalog')

    assert.equal(res.status, 200)
    assert.deepEqual(res.body.meta.degraded, ['review-service'])
    assert.equal(res.body.data.length, 3)
    assert.ok(res.body.data.every((product) => product.rating === null))
  })
})
