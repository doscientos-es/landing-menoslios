/* With the production build served and Playwright installed; see premium.browser.cjs. */
const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:4190/')

async function test() {
  const errors = []
  for (const width of [390, 1280]) {
    const browser = await chromium.launch({
      ...(process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }),
      ...(process.env.CHROMIUM_RESTRICTED === '1' && {
        args: ['--no-zygote', '--single-process', '--disable-gpu', '--disable-software-rasterizer'],
      }),
      })
    try {
      const mobile = width === 390
      const page = await browser.newPage({
        viewport: { width, height: 800 },
        reducedMotion: mobile ? 'reduce' : 'no-preference',
        hasTouch: mobile,
      })
      page.on('pageerror', (error) => errors.push(error.message))
      await page.route('**/*', (route) =>
        new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort())
      await page.goto(base.href)
      const dialog = page.getByRole('dialog', { name: 'Imagen ampliada' })
      const close = dialog.getByRole('button', { name: 'Cerrar imagen ampliada' })
      const gallery = page.getByRole('button', { name: 'Ampliar captura de Presupuestos', exact: true })
      const siteUrl = page.url()
      const historyLength = await page.evaluate(() => history.length)

      async function openZoom(trigger, mode = 'click') {
        if (mode === 'keyboard') {
          await trigger.focus()
          await page.keyboard.press('Enter')
        } else if (mode === 'touch') await trigger.tap()
        else await trigger.click()
        await dialog.waitFor()
        const image = dialog.getByRole('img')
        const expectedAlt = await trigger.locator('img').count() ? await trigger.locator('img').getAttribute('alt') : null
        await page.waitForFunction(() => {
          const image = document.querySelector('#image-zoom img')
          return image.complete && image.naturalWidth > 0
        })
        if (expectedAlt) assert.equal(await image.getAttribute('alt'), expectedAlt)
        assert.equal(await close.evaluate((e) => e === document.activeElement), true)
        assert.equal(await image.evaluate((e) => {
          const box = e.getBoundingClientRect()
          return box.width > 0 && box.height > 0 && box.width <= window.innerWidth && box.height < window.innerHeight
        }), true)
        assert.equal(await page.evaluate(() => document.querySelector('#image-zoom').matches(':modal')), true)
        if (mobile) assert.equal(await image.evaluate((e) => e.getAnimations().length), 0)
      }

      await openZoom(gallery, mobile ? 'touch' : 'keyboard')
      const atZoom = await page.evaluate(() => scrollY)
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(() => {
        const active = document.activeElement
        return active === document.body || Boolean(active?.closest('#image-zoom'))
      }), true)
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
      await page.waitForFunction(() => document.activeElement?.classList.contains('gallery-link'))
      assert.equal(await page.evaluate(() => scrollY), atZoom)
      assert.equal(page.url(), siteUrl)
      assert.equal(await page.evaluate(() => history.length), historyLength)

      const hero = page.locator('.hero-figure button')
      await openZoom(hero, mobile ? 'touch' : 'click')
      await close.click()
      await dialog.waitFor({ state: 'hidden' })

      const tour = page.locator('[data-tour]')
      const hotspot = tour.locator('[data-tour-target]:visible').first()
      await hotspot.click()
      assert.equal(await dialog.isVisible(), false)
      assert.equal(await hotspot.getAttribute('aria-pressed'), 'true')
      const tourZoom = tour.locator('.tour-zoom:visible').first()
      await openZoom(tourZoom)
      // Tap the empty top-left area, not the enlarged image or the close button.
      await page.mouse.click(10, 10)
      await dialog.waitFor({ state: 'hidden' })
      assert.equal(await hotspot.getAttribute('aria-pressed'), 'true')

      await page.goto(new URL('/sectores/instalaciones/', base).href)
      await openZoom(page.locator('main figure button').first(), mobile ? 'touch' : 'keyboard')
      await close.click()
      await dialog.waitFor({ state: 'hidden' })
    } finally {
      await browser.close()
    }
  }
  assert.deepEqual(errors, [])
  console.log('Zoom at 390 / 1280: tap, keyboard, Escape, backdrop, focus, URL, scroll, reduced motion and tour')
}
test().catch((error) => { console.error(error); process.exitCode = 1 })
