/* Optional local smoke, with dist served and Playwright/Chromium available.
 * BASE_URL=http://127.0.0.1:4190 PLAYWRIGHT_MODULE=/ruta/playwright
 * CHROMIUM_PATH=/ruta/chromium node tests/premium.browser.cjs
 */
const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:4190/')

async function smoke() {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }),
    ...(process.env.CHROMIUM_RESTRICTED === '1' && {
      args: ['--no-zygote', '--single-process', '--disable-gpu', '--disable-software-rasterizer'],
    }),
  })
  const clips = []
  try {
    const context = await browser.newContext({
      viewport: { width: 320, height: 740 },
      reducedMotion: 'reduce',
    })
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url())
      return url.origin === base.origin ? route.continue() : route.abort()
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.endsWith('.mp4')) clips.push(request.url())
    })
    await page.goto(base.href)
    const panel = page.locator('header').getByRole('link', { name: 'Ir a mi panel' })
    assert.equal(await panel.isVisible(), true)
    assert.equal(await panel.getAttribute('href'), 'https://app.menoslios.com/entrar')
    const signupUrl = 'https://app.menoslios.com/registro'
    const bookingUrl = 'https://cal.com/demo-grupal-de-menoslios'
    const heroSignup = page.locator('.hero').getByRole('link', { name: 'Configurar mi empresa' })
    assert.equal(await heroSignup.getAttribute('href'), signupUrl)
    assert.equal(await page.locator('#alta').getByRole('link', { name: 'Configurar mi empresa' }).getAttribute('href'), signupUrl)
    const sample = page.locator('.hero').getByRole('link', { name: 'Probar un trabajo de ejemplo' })
    await sample.press('Enter')
    assert.equal(new URL(page.url()).hash, '#demo-producto')
    const interactive = page.locator('#demo-producto')
    await interactive.getByRole('button', { name: 'Aceptar presupuesto' }).press('Enter')
    await interactive.getByRole('button', { name: 'Ir a la agenda' }).waitFor()
    assert.equal(await interactive.getByRole('link', { name: 'Configurar mi empresa' }).getAttribute('href'), signupUrl)
    assert.equal(await interactive.getByRole('link', { name: 'Unirme a la siguiente demo' }).getAttribute('href'), bookingUrl)
    await page.evaluate(() => window.scrollTo(0, 0))

    const hero = page.locator('.hero img')
    assert.equal(await hero.evaluate((img) => img.complete && img.naturalWidth === 1080), true)
    const menu = page.locator('[data-header-menu]')
    const summary = menu.locator('summary')
    await summary.focus()
    await summary.press('Enter')
    assert.equal(await menu.evaluate((element) => element.open), true)
    assert.equal(await menu.getByRole('link', { name: 'Configurar mi empresa' }).getAttribute('href'), signupUrl)
    assert.equal(await menu.getByRole('link', { name: 'Unirme a la siguiente demo' }).getAttribute('href'), bookingUrl)
    await page.keyboard.press('Escape')
    assert.equal(await menu.evaluate((element) => element.open), false)
    assert.equal(await summary.evaluate((element) => element === document.activeElement), true)
    if (process.env.SCREENSHOT_DIR) {
      await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/menoslios-320.png` })
    }

    const product = page.locator('#en-pantalla')
    for (const image of await product.locator('img:visible').all()) {
      await image.scrollIntoViewIfNeeded()
      await image.evaluate((element) => element.decode())
      assert.ok(await image.evaluate((element) => element.naturalWidth > 0 && Boolean(element.alt)))
    }
    const tour = product.locator('[data-tour]')
    assert.equal(await tour.getByText('Leer el recorrido en texto', { exact: true }).count(), 0)
    assert.equal(await tour.getByRole('list', { name: 'Pasos: Desde la oficina' }).getByRole('button').count(), 3)
    assert.equal(await tour.getByRole('button', { name: 'Reproducir' }).isVisible(), true)
    assert.equal(await tour.locator('.tour-screen:visible').evaluate((element) => getComputedStyle(element).animationName), 'none')
    assert.deepEqual(clips, [], 'El recorrido no solicita ningún MP4.')

    for (const width of [320, 390, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px overflow`)
      assert.ok(await panel.isVisible())
      await page.evaluate(() => window.scrollTo(0, 0))
      const [start, evaluate] = await Promise.all([heroSignup.boundingBox(), sample.boundingBox()])
      assert.ok(start && start.height >= 44 && start.y + start.height <= 680, `CTA visible a ${width}px`)
      assert.ok(evaluate && evaluate.height >= 44 && evaluate.y + evaluate.height <= 680, `Demo visible a ${width}px`)
      if (width >= 1024) {
        const topSignup = page.locator('header').getByRole('link', { name: 'Configurar mi empresa' })
        assert.equal(await topSignup.getAttribute('href'), signupUrl)
      }
    }
    if (process.env.SCREENSHOT_DIR) {
      await page.evaluate(() => {
        document.activeElement?.blur()
        window.scrollTo(0, 0)
      })
      await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/menoslios-1280.png`, fullPage: true })
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
  console.log('Landing a 320/390/768/1024/1280 px: alta y demo por encima del primer scroll, demo interactiva con teclado, panel normal, menú accesible y vídeo sin reproducción automática.')
}

smoke().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
