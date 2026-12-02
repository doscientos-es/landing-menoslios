/* Run against a built landing served locally; uses a synthetic public catalogue. */
const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:4193/')
const catalogue = {
  base_monthly_cents: 3480,
  base_yearly_cents: 34800,
  seat_monthly_cents: 800,
  seat_yearly_cents: 9600,
  modules: [
    { code: 'workers', unit: 'company', monthly_cents: 900, yearly_cents: 9000 },
    { code: 'ai', unit: 'person', monthly_cents: 375, yearly_cents: 4500 },
  ],
}

async function main() {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }),
  })
  try {
    const context = await browser.newContext({
      viewport: { width: 320, height: 700 },
      reducedMotion: 'reduce',
    })
    let pricingRequests = 0
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.origin === base.origin) return route.continue()
      if (url.href === 'https://app.menoslios.com/api/public-pricing') {
        pricingRequests++
        return route.fulfill({
          status: pricingRequests === 1 ? 503 : 200,
          json: pricingRequests === 1 ? {} : catalogue,
          headers: { 'Access-Control-Allow-Origin': '*' },
        })
      }
      return route.abort()
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(base.href)
    const section = page.locator('#precios')
    assert.match(
      await section
        .getByRole('link', { name: 'Configurar mi plan' })
        .getAttribute('href'),
      /app\.menoslios\.com\/precios$/,
    )
    const retry = section.getByRole('button', { name: 'Reintentar carga' })
    await retry.waitFor()
    assert.match(await section.getByRole('status').textContent(), /No se pudieron cargar/)
    assert.equal(await section.locator('[data-base-amount]').isVisible(), false)
    await retry.focus()
    await retry.press('Enter')
    const monthly = section.getByRole('button', { name: 'Mensual', exact: true })
    const annual = section.getByRole('button', { name: 'Anual', exact: true })
    await monthly.waitFor()
    assert.equal(await annual.evaluate((e) => e === document.activeElement), true)
    assert.equal(await annual.getAttribute('aria-pressed'), 'true')
    assert.equal(await monthly.getAttribute('aria-pressed'), 'false')
    const amount = section.locator('[data-base-amount]')
    const detail = section.locator('[data-base-detail]')
    const charge = section.locator('[data-payment-charge]')
    const badge = section.locator('[data-price-savings]')
    assert.match(await amount.innerText(), /^29\s*€$/)
    assert.equal(await section.locator('[data-base-unit]').innerText(), '/mes')
    assert.equal(await detail.innerText(), 'con pago anual')
    assert.equal(await badge.innerText(), '2 meses de ahorro')
    assert.equal(await section.locator('details').count(), 0)
    assert.equal(await charge.isVisible(), true)
    assert.match(await charge.innerText(), /^Se cobran 348\s*€ sin IVA en un único pago al año\.$/)
    assert.equal(await section.locator('[data-module-prices]').count(), 0)
    assert.doesNotMatch(
      await section.innerText(),
      /Trabajadores|Proveedores|Asistente de IA|\bMCP\b/,
    )
    await monthly.focus()
    await monthly.press('Enter')
    assert.equal(await monthly.getAttribute('aria-pressed'), 'true')
    assert.equal(await annual.getAttribute('aria-pressed'), 'false')
    assert.match(await amount.innerText(), /^34,80\s*€$/)
    assert.equal(await detail.innerText(), 'con pago mensual')
    assert.equal(await badge.isVisible(), false)
    assert.equal(await charge.isVisible(), true)
    assert.match(await charge.innerText(), /34,80\s*€ sin IVA cada mes/)
    await annual.focus()
    await annual.press('Space')
    assert.equal(await annual.getAttribute('aria-pressed'), 'true')
    assert.match(await amount.innerText(), /^29\s*€$/)
    assert.equal(await detail.innerText(), 'con pago anual')
    assert.match(await charge.innerText(), /348\s*€ sin IVA en un único pago al año/)

    const ai = page.locator('#asistente')
    assert.equal(await ai.locator('details[open]').count(), 1)
    const partExample = ai.getByText('Redactar un parte', { exact: false }).first()
    await partExample.press('Enter')
    assert.equal(await ai.locator('details[open]').count(), 1)
    assert.match(
      await ai.locator('details[open]').innerText(),
      /trabajo realizado, incidencias y próximos pasos/s,
    )
    const connector = ai.getByRole('article', { name: 'También desde ChatGPT' })
    const setup = connector.locator('summary')
    assert.match(await connector.innerText(), /Busca un cliente por nombre.*sin cambiar nada/s)
    assert.match(await section.getByRole('article', { name: 'Lía · Módulo opcional' }).innerText(), /Sin coste adicional por el conector/)
    assert.equal(await connector.locator('code').isVisible(), false)
    await section.getByRole('link', { name: 'Ver cómo funciona en ChatGPT' }).click()
    assert.equal(new URL(page.url()).hash, '#lia-en-chatgpt')
    await setup.focus()
    await setup.press('Enter')
    assert.equal(await connector.locator('code').innerText(), 'https://mcp.menoslios.com/mcp')
    assert.equal(await connector.getByRole('link', { name: 'Guía de ChatGPT' }).isVisible(), true)
    const integrations = await page.locator('#integraciones').innerText()
    assert.match(
      integrations,
      /Google Calendar.*Contactos de Google.*Microsoft Excel y CSV.*Stripe.*aún no están activos/s,
    )
    assert.doesNotMatch(integrations, /Conexión pendiente/)
    const supplierDocuments = page.getByRole('region', { name: 'Importar materiales desde PDF' })
    for (const name of ['OBRAMAT', 'Leroy Merlin']) {
      const logo = supplierDocuments.getByRole('img', { name, exact: true })
      await logo.scrollIntoViewIfNeeded()
      assert.equal(await logo.isVisible(), true)
      assert.ok(await logo.evaluate(async (image) => {
        await image.decode()
        return image.naturalWidth > 0
      }))
    }
    assert.match(await supplierDocuments.innerText(), /Estamos probando.*No necesitas conectar/s)
    assert.equal(pricingRequests, 2)

    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      assert.equal(await charge.isVisible(), true)
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `Overflow a ${width}px`,
      )
    }
    assert.deepEqual(errors, [])
    const noScript = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 320, height: 740 },
    })
    const fallback = await noScript.newPage()
    await fallback.goto(base.href)
    assert.equal(
      await fallback.getByRole('region', { name: 'Importar materiales desde PDF' }).isVisible(),
      true,
    )
    const fallbackSetup = fallback.locator('#lia-en-chatgpt summary')
    await fallbackSetup.click()
    assert.equal(await fallback.locator('#lia-en-chatgpt code').isVisible(), true)
    assert.match(await fallback.locator('[data-price-status]').innerText(), /catálogo/)
    assert.equal(await fallback.locator('[data-period]').isVisible(), false)
    assert.equal(await fallback.locator('[data-payment-charge]').isVisible(), false)
    assert.equal(
      await fallback.getByRole('link', { name: 'Configurar mi plan' }).isVisible(),
      true,
    )
  } finally {
    await browser.close()
  }
}

main()
  .then(() =>
    console.log(
      'Precios mensuales/anuales, sin importes de relleno, carga/error/reintento accesible, IA interactiva, integraciones y 320–1440 px.',
    ),
  )
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
