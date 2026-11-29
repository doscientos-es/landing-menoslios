import assert from 'node:assert/strict'
import { test } from 'node:test'

import { loadPricing } from '../src/config/pricing.mjs'

const endpoint = 'https://example.test/api/public-pricing'
const response = (base, modulePrice) =>
  Response.json({
    base_monthly_cents: base,
    base_yearly_cents: base * 10,
    seat_monthly_cents: 800,
    seat_yearly_cents: 9600,
    modules: [{ code: 'ai', monthly_cents: modulePrice, yearly_cents: 4500, unit: 'person' }],
  })
const memoryStorage = () => {
  const values = new Map()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  }
}

test('uses the newest catalogue and does not reproduce former hard-coded rates', async () => {
  const before = await loadPricing(endpoint, () => response(2900, 375))
  const after = await loadPricing(endpoint, (url, opts) => {
    assert.equal(url, endpoint)
    assert.equal(opts.credentials, 'omit')
    return response(3100, 400)
  })
  assert.equal(before.base_monthly_cents, 2900)
  assert.equal(after.base_monthly_cents, 3100)
  assert.equal(after.base_yearly_cents, 31000)
  assert.deepEqual(after.modules[0], {
    code: 'ai',
    name: 'Asistente de IA',
    monthly_cents: 400,
    yearly_cents: 4500,
    unit: 'person',
  })
})

test('missing or malformed upstream rates do not display invented amounts', async () => {
  await assert.rejects(loadPricing(endpoint, () => new Response('', { status: 503 })))
  await assert.rejects(loadPricing(endpoint, () => response(0, 375)))
  await assert.rejects(loadPricing(endpoint, () => response(2900, 0)))
})

test('reuses a validated catalogue for one hour, then loads the latest prices', async () => {
  const storage = memoryStorage()
  let time = 1000
  let calls = 0
  const fetcher = () => response(++calls === 1 ? 2900 : 3100, 375)
  const options = { storage, now: () => time }
  assert.equal((await loadPricing(endpoint, fetcher, options)).base_monthly_cents, 2900)
  time += 60 * 60 * 1000 - 1
  assert.equal((await loadPricing(endpoint, fetcher, options)).base_monthly_cents, 2900)
  assert.equal(calls, 1)
  time += 1
  assert.equal((await loadPricing(endpoint, fetcher, options)).base_monthly_cents, 3100)
  assert.equal(calls, 2)
})

test('does not reuse a cache from another endpoint or a corrupt catalogue', async () => {
  const storage = memoryStorage()
  const options = { storage, now: () => 1000 }
  const key = `menoslios:pricing:${endpoint}`
  storage.setItem(key, JSON.stringify({ storedAt: 1000, value: { base_monthly_cents: 1 } }))
  assert.equal(
    (await loadPricing(endpoint, () => response(2900, 375), options)).base_monthly_cents,
    2900,
  )
  assert.equal(
    (await loadPricing(`${endpoint}/other`, () => response(3100, 400), options)).base_monthly_cents,
    3100,
  )
})

test('ignores unavailable storage and never caches failed responses', async () => {
  const unavailable = {
    getItem() {
      throw new Error()
    },
    setItem() {
      throw new Error()
    },
  }
  assert.equal(
    (await loadPricing(endpoint, () => response(2900, 375), { storage: unavailable }))
      .base_monthly_cents,
    2900,
  )
  const storage = memoryStorage()
  await assert.rejects(loadPricing(endpoint, () => response(2900, 0), { storage }))
  assert.equal(
    (await loadPricing(endpoint, () => response(3100, 400), { storage })).base_monthly_cents,
    3100,
  )
})

test('does not display expired cached prices when the API fails', async () => {
  const storage = memoryStorage()
  let time = 1000
  const options = { storage, now: () => time }
  await loadPricing(endpoint, () => response(2900, 375), options)
  time += 60 * 60 * 1000
  await assert.rejects(loadPricing(endpoint, () => new Response('', { status: 503 }), options))
})
