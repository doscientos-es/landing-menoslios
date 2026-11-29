const assert = require('node:assert/strict')
const { readFile } = require('node:fs/promises')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:4196/')

async function verify() {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }),
  })
  try {
    const context = await browser.newContext({ javaScriptEnabled: false, acceptDownloads: true, viewport: { width: 320, height: 800 } })
    const outbound = []
    await context.route('**/*', (route) => {
      if (new URL(route.request().url()).origin === base.origin) return route.continue()
      outbound.push(route.request().url())
      return route.abort()
    })
    const page = await context.newPage()
    await page.goto(base.href)
    assert.equal(await page.locator('h1').innerText(), 'Del presupuesto al cobro.')
    assert.equal(await page.evaluate(async () => {
      await document.fonts.ready
      return [...document.fonts].some((font) => font.family === 'Onest' && font.status === 'loaded')
    }), true)
    const journey = page.locator('#ejemplo-ruta')
    assert.match(await journey.innerText(), /Cambio de filtros/)
    await journey.getByText('Lunes').click()
    assert.match(await journey.locator('details[open]').innerText(), /Revisión de climatización/)
    assert.equal(await journey.locator('details[open]').count(), 1)

    const billing = page.locator('#ejemplo-trimestre')
    assert.match(await billing.innerText(), /631,00/)
    const earlier = billing.getByRole('radio', { name: '1.er trimestre' })
    await earlier.focus()
    await page.keyboard.press('Space')
    assert.equal(await earlier.isChecked(), true)
    assert.match(await billing.innerText(), /610,00/)
    assert.doesNotMatch(await billing.innerText(), /EJ-024/)
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      billing.getByRole('link', { name: 'Descargar CSV de ejemplo' }).click(),
    ])
    assert.equal(file.suggestedFilename(), 'menos-lios-ejemplo-t1.csv')
    const csv = await readFile(await file.path(), 'utf8')
    assert.match(csv, /EJ-008;23\/01;185,00/)
    assert.match(csv, /EJ-019;04\/03;425,00/)
    assert.doesNotMatch(csv, /EJ-024/)
    assert.deepEqual(outbound, [])
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width))
    }
    await context.close()
  } finally {
    await browser.close()
  }
}

verify().then(() => console.log('Onest, agenda, CSV, teclado y tamaños verificados sin JavaScript.')).catch((error) => {
  console.error(error)
  process.exitCode = 1
})
