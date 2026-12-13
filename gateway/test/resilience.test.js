// test/resilience.test.js
// Uji pola resilience tanpa jaringan: waktu dan keacakan diganti fungsi palsu.
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { CircuitOpenError, UpstreamError, describeFailure } from '../failures.js'
import { backoffDelay, createBreaker, retry } from '../resilience.js'
import { isRetryable, isServiceFailure } from '../upstream.js'

const base = { retries: 2, baseMs: 100, capMs: 1000 }

// Task yang selalu gagal, dan menghitung berapa kali dipanggil.
function failing(times = Infinity, error = new Error('gagal')) {
  let calls = 0

  return {
    calls: () => calls,
    task: async () => {
      calls++
      if (calls <= times) throw error
      return 'ok'
    },
  }
}

describe('backoffDelay', () => {
  it('memilih jeda antara nol dan batas atas percobaan pertama', () => {
    assert.equal(backoffDelay(0, { baseMs: 100, capMs: 1000 }, () => 0), 0)
    assert.equal(backoffDelay(0, { baseMs: 100, capMs: 1000 }, () => 0.5), 50)
    assert.ok(backoffDelay(0, { baseMs: 100, capMs: 1000 }, () => 0.999) < 100)
  })

  it('batas atas naik dua kali lipat setiap percobaan', () => {
    assert.ok(backoffDelay(1, { baseMs: 100, capMs: 1000 }, () => 0.999) < 200)
    assert.ok(backoffDelay(2, { baseMs: 100, capMs: 1000 }, () => 0.999) < 400)
    assert.ok(backoffDelay(3, { baseMs: 100, capMs: 1000 }, () => 0.999) < 800)
  })

  it('tidak melewati capMs walau percobaannya banyak', () => {
    assert.ok(backoffDelay(10, { baseMs: 100, capMs: 1000 }, () => 0.999) < 1000)
  })
})

describe('retry', () => {
  it('mengembalikan hasil percobaan pertama tanpa menunggu', async () => {
    let calls = 0
    const result = await retry(
      async () => {
        calls++
        return 'ok'
      },
      { ...base, wait: async () => assert.fail('tidak boleh menunggu'), random: () => 0 },
    )

    assert.equal(result, 'ok')
    assert.equal(calls, 1)
  })

  it('mengulang sampai batas retries, lalu melempar error terakhir', async () => {
    const { task, calls } = failing()
    const error = new UpstreamError('gagal', { service: 'x', status: 503 })

    await assert.rejects(
      retry(async () => {
        await task()
      }, { ...base, wait: async () => {}, random: () => 0 }),
      (err) => err instanceof Error && err.message === 'gagal',
    )

    // Satu percobaan awal + dua pengulangan.
    assert.equal(calls(), 3)
  })

  it('berhenti seketika kalau shouldRetry menjawab tidak', async () => {
    let calls = 0

    await assert.rejects(
      retry(
        async () => {
          calls++
          throw new UpstreamError('tidak boleh diulang', { service: 'x', status: 500 })
        },
        { ...base, shouldRetry: isRetryable, wait: async () => {}, random: () => 0 },
      ),
    )

    assert.equal(calls, 1)
  })

  it('menghormati Retry-After dari service', async () => {
    const waits = []
    let calls = 0

    await retry(
      async () => {
        calls++
        if (calls === 1) {
          throw new UpstreamError('coba lagi', { service: 'x', status: 429, retryAfterMs: 1000 })
        }
        return 'ok'
      },
      { ...base, wait: async (ms) => waits.push(ms), random: () => 0 },
    )

    assert.equal(calls, 2)
    assert.deepEqual(waits, [1000])
  })

  it('berhenti lebih awal kalau sisa anggaran tidak cukup untuk menunggu', async () => {
    let clock = 0
    const waits = []
    const { task, calls } = failing(10)

    await assert.rejects(
      retry(task, {
        ...base,
        budgetMs: 40,
        random: () => 0.5, // jeda 50 ms
        now: () => clock,
        wait: async (ms) => {
          waits.push(ms)
          clock += ms
        },
      }),
    )

    assert.equal(calls(), 1) // jeda 50 ms sudah melebihi sisa anggaran 40 ms
    assert.deepEqual(waits, [])
  })

  it('memberi sisa anggaran yang makin kecil ke setiap percobaan', async () => {
    let clock = 0
    const remaining = []

    await assert.rejects(
      retry(
        async ({ remainingMs }) => {
          remaining.push(remainingMs)
          throw new Error('gagal')
        },
        {
          ...base,
          budgetMs: 500,
          now: () => clock,
          wait: async (ms) => {
            clock += ms
          },
          random: () => 0.5,
        },
      ),
    )

    assert.equal(remaining.length, 3)
    assert.ok(remaining[0] > remaining[1])
    assert.ok(remaining[1] > remaining[2])
  })
})

describe('createBreaker', () => {
  function breakerWith(overrides = {}) {
    let clock = 0

    return {
      breaker: createBreaker({
        name: 'product-service',
        failureThreshold: 2,
        resetMs: 100,
        now: () => clock,
        ...overrides,
      }),
      advance: (ms) => {
        clock += ms
      },
    }
  }

  it('mulai dari keadaan closed dan mengizinkan request', () => {
    const { breaker } = breakerWith()

    assert.equal(breaker.snapshot().state, 'closed')
    assert.equal(breaker.tryAcquire(), true)
    breaker.release()
  })

  it('terbuka setelah gagal berturut-turut mencapai batas', async () => {
    const { breaker } = breakerWith()

    await assert.rejects(
      breaker.execute(async () => {
        throw new Error('gagal')
      }),
    )
    await assert.rejects(
      breaker.execute(async () => {
        throw new Error('gagal')
      }),
    )

    assert.equal(breaker.snapshot().state, 'open')
    assert.equal(breaker.snapshot().failures, 2)
    assert.equal(breaker.tryAcquire(), false)
  })

  it('melempar CircuitOpenError tanpa menjalankan task saat terbuka', async () => {
    const { breaker } = breakerWith({ failureThreshold: 1 })
    let called = 0

    await assert.rejects(
      breaker.execute(async () => {
        called++
        throw new Error('gagal')
      }),
    )

    await assert.rejects(
      breaker.execute(async () => {
        called++
        return 'ok'
      }),
      (error) => error instanceof CircuitOpenError && error.service === 'product-service',
    )

    assert.equal(called, 1)
  })

  it('setelah resetMs hanya mengizinkan satu request percobaan', () => {
    const { breaker, advance } = breakerWith()
    breaker.recordFailure()
    breaker.recordFailure()
    advance(100)

    assert.equal(breaker.tryAcquire(), true)
    assert.equal(breaker.snapshot().state, 'half-open')
    assert.equal(breaker.tryAcquire(), false) // percobaan lain masih berjalan
  })

  it('menutup kembali setelah percobaan di half-open berhasil', () => {
    const { breaker, advance } = breakerWith()
    breaker.recordFailure()
    breaker.recordFailure()
    advance(100)

    assert.equal(breaker.tryAcquire(), true)
    breaker.recordSuccess()

    assert.equal(breaker.snapshot().state, 'closed')
    assert.equal(breaker.snapshot().failures, 0)
    assert.equal(breaker.tryAcquire(), true)
  })

  it('kembali terbuka dan menghitung ulang jeda kalau percobaan gagal', () => {
    const { breaker, advance } = breakerWith()
    breaker.recordFailure()
    breaker.recordFailure()
    advance(100)
    breaker.tryAcquire()

    advance(30)
    breaker.recordFailure()

    assert.equal(breaker.snapshot().state, 'open')
    assert.ok(breaker.snapshot().retryAfterMs > 60)
  })

  it('release mengembalikan jatah percobaan yang dibatalkan', () => {
    const { breaker, advance } = breakerWith()
    breaker.recordFailure()
    breaker.recordFailure()
    advance(100)

    assert.equal(breaker.tryAcquire(), true)
    assert.equal(breaker.tryAcquire(), false)

    breaker.release()

    assert.equal(breaker.tryAcquire(), true)
  })

  it('mengabaikan keberhasilan terlambat saat breaker sudah terbuka', () => {
    const { breaker } = breakerWith()
    breaker.recordFailure()
    breaker.recordFailure()

    breaker.recordSuccess() // jawaban lama, bukan bukti service pulih

    assert.equal(breaker.snapshot().state, 'open')
  })

  it('error yang bukan salah service tidak dihitung gagal', async () => {
    const { breaker } = breakerWith({ isFailure: (error) => error.status >= 500 })

    await assert.rejects(
      breaker.execute(async () => {
        throw { status: 404 }
      }),
    )

    assert.equal(breaker.snapshot().state, 'closed')
    assert.equal(breaker.snapshot().failures, 0)
  })
})

describe('klasifikasi kegagalan', () => {
  const upstream = (status) => new UpstreamError('gagal', { service: 'x', status })

  it('membedakan kegagalan sementara dari kesalahan request', () => {
    for (const status of [408, 429, 502, 503, 504]) {
      assert.equal(isRetryable(upstream(status)), true, `status ${status}`)
    }

    for (const status of [400, 404, 422, 500]) {
      assert.equal(isRetryable(upstream(status)), false, `status ${status}`)
    }

    assert.equal(isRetryable(new CircuitOpenError('x', 1000)), false)
  })

  it('hanya 5xx dan tanpa jawaban yang dihitung sebagai service bermasalah', () => {
    assert.equal(isServiceFailure(upstream(0)), true)
    assert.equal(isServiceFailure(upstream(500)), true)
    assert.equal(isServiceFailure(upstream(503)), true)
    assert.equal(isServiceFailure(upstream(404)), false)
    assert.equal(isServiceFailure(new CircuitOpenError('x', 0)), false)
  })

  it('menerjemahkan error menjadi status HTTP yang tepat', () => {
    const timeout = describeFailure(
      new UpstreamError('x', { service: 'review-service', code: 'TIMEOUT' }),
    )
    assert.equal(timeout.status, 504)
    assert.match(timeout.message, /terlalu lama menjawab/)

    const network = describeFailure(
      new UpstreamError('x', { service: 'review-service', code: 'NETWORK' }),
    )
    assert.equal(network.status, 502)
    assert.match(network.message, /sedang bermasalah/)

    const open = describeFailure(new CircuitOpenError('review-service', 2500))
    assert.equal(open.status, 503)
    assert.equal(open.headers['Retry-After'], '3')
    assert.match(open.message, /sedang tidak tersedia/)

    assert.equal(describeFailure(new Error('lain')), null)
  })
})
