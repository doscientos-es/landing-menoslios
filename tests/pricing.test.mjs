import assert from 'node:assert/strict'
import { test } from 'node:test'

import { loadPricing, pricingPresentation } from '../src/config/pricing.mjs'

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
  const key = `menoslios:pricing:v2:${endpoint}`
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

test('ignores cached prices from before the current public offer', async () => {
  const storage = memoryStorage()
  storage.setItem(
    `menoslios:pricing:${endpoint}`,
    JSON.stringify({ storedAt: 1000, value: await response(2900, 375).json() }),
  )
  let calls = 0
  const pricing = await loadPricing(
    endpoint,
    () => {
      calls++
      return response(3900, 375)
    },
    { storage, now: () => 1000 },
  )
  assert.equal(calls, 1)
  assert.equal(pricing.base_monthly_cents, 3900)
})

test('ignores the previous catalogue cache and reloads Trabajadores at 9 euros per company', async () => {
  const storage = memoryStorage()
  const stale = await response(3900, 375).json()
  stale.modules = [{ code: 'workers', monthly_cents: 800, yearly_cents: 8000, unit: 'company' }]
  storage.setItem(
    `menoslios:pricing:v2:${endpoint}`,
    JSON.stringify({ storedAt: 1000, value: stale }),
  )
  const current = {
    ...stale,
    modules: [{ code: 'workers', monthly_cents: 900, yearly_cents: 9000, unit: 'company' }],
  }

  const pricing = await loadPricing(endpoint, () => Response.json(current), {
    storage,
    now: () => 1000,
  })

  assert.deepEqual(pricing.modules[0], {
    code: 'workers',
    monthly_cents: 900,
    yearly_cents: 9000,
    unit: 'company',
    name: 'Trabajadores',
  })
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


const normalizeSpaces = (text) => text.replaceAll('\u00a0', ' ')

test('shows the annual equivalent with a conditional badge and discloses the exact charge', () => {
  const pricing = { base_monthly_cents: 3480, base_yearly_cents: 34800 }
  const annual = pricingPresentation(pricing, 'yearly')
  assert.equal(normalizeSpaces(annual.amount), '29 €')
  assert.equal(annual.qualifier, 'con pago anual')
  assert.equal(normalizeSpaces(annual.charge), 'Se cobran 348 € sin IVA en un único pago al año.')
  assert.equal(annual.badge, '2 meses de ahorro')
  const monthly = pricingPresentation(pricing, 'monthly')
  assert.equal(normalizeSpaces(monthly.amount), '34,80 €')
  assert.equal(monthly.qualifier, 'con pago mensual')
  assert.equal(normalizeSpaces(monthly.charge), 'Se cobran 34,80 € sin IVA cada mes.')
  assert.equal(monthly.badge, '')
})

test('labels rounded equivalents and never invents a two-month offer', () => {
  const rounded = pricingPresentation({ base_monthly_cents: 3400, base_yearly_cents: 35001 }, 'yearly')
  assert.equal(normalizeSpaces(rounded.amount), '≈ 29,17 €')
  assert.equal(normalizeSpaces(rounded.charge), 'Se cobran 350,01 € sin IVA en un único pago al año.')
  assert.equal(normalizeSpaces(rounded.badge), 'Ahorra 57,99 € al año')
  for (const price of [34800, 34900]) {
    const regular = pricingPresentation({ base_monthly_cents: 2900, base_yearly_cents: price }, 'yearly')
    assert.equal(regular.badge, '')
  }
})
