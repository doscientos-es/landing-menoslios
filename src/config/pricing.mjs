const names = {
  workers: 'Trabajadores',
  procurement: 'Proveedores',
  ai: 'Asistente de IA',
  mcp: 'MCP',
}
const validAmount = (value) => Number.isSafeInteger(value) && value > 0
const cacheLifetime = 60 * 60 * 1000

function validatePricing(value) {
  const base = [
    'base_monthly_cents',
    'base_yearly_cents',
    'seat_monthly_cents',
    'seat_yearly_cents',
  ]
  if (!value || !base.every((key) => validAmount(value[key])) || !Array.isArray(value.modules))
    throw new Error('Invalid catalogue')
  const modules = value.modules
    .filter((rate) => rate && Object.hasOwn(names, rate.code))
    .map((rate) => {
      if (
        !validAmount(rate.monthly_cents) ||
        !validAmount(rate.yearly_cents) ||
        (rate.unit !== 'company' && rate.unit !== 'person')
      )
        throw new Error('Invalid module')
      return { ...rate, name: names[rate.code] }
    })
  return { ...value, modules }
}

function browserStorage() {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

// Cache only validated public rates. Storage may be unavailable or disabled.
export async function loadPricing(
  endpoint,
  fetcher = fetch,
  { storage = browserStorage(), now = Date.now } = {},
) {
  const key = `menoslios:pricing:v3:${endpoint}`
  try {
    const cached = JSON.parse(storage?.getItem(key) ?? 'null')
    const age = now() - cached?.storedAt
    if (Number.isFinite(age) && age >= 0 && age < cacheLifetime)
      return validatePricing(cached.value)
  } catch {
    // Ignore corrupt or inaccessible cache entries and fetch the current catalogue.
  }

  const response = await fetcher(endpoint, {
    credentials: 'omit',
    signal: AbortSignal.timeout(6000),
  })
  if (!response.ok) throw new Error('Pricing unavailable')
  const value = await response.json()
  const pricing = validatePricing(value)
  try {
    storage?.setItem(key, JSON.stringify({ storedAt: now(), value }))
  } catch {
    /* Continue without cache. */
  }
  return pricing
}

const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })
const wholeEuros = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})
const money = (cents) => (cents % 100 === 0 ? wholeEuros : euros).format(cents / 100)

export function pricingPresentation(pricing, period) {
  const monthly = pricing.base_monthly_cents
  const yearly = pricing.base_yearly_cents
  if (period === 'monthly') {
    return {
      amount: money(monthly),
      qualifier: 'con pago mensual',
      charge: `Se cobran ${money(monthly)} sin IVA cada mes.`,
      badge: '',
    }
  }

  const savings = BigInt(monthly) * 12n - BigInt(yearly)
  return {
    amount: `${yearly % 12 ? '≈ ' : ''}${money(Math.round(yearly / 12))}`,
    qualifier: 'con pago anual',
    charge: `Se cobran ${money(yearly)} sin IVA en un único pago al año.`,
    badge:
      savings === BigInt(monthly) * 2n
        ? '2 meses de ahorro'
        : savings > 0n
          ? `Ahorra ${money(Number(savings))} al año`
          : '',
  }
}
