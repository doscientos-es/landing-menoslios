/* Local browser smoke against a built landing.
 * BASE_URL=http://127.0.0.1:4433 PLAYWRIGHT_MODULE=/ruta/playwright
 * CHROMIUM_PATH=/ruta/chromium CHROMIUM_RESTRICTED=1 node tests/recorrido-guiado.browser.cjs
 */
const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:4433/')

async function smoke() {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }),
    ...(process.env.CHROMIUM_RESTRICTED === '1' && {
      args: ['--no-zygote', '--single-process', '--disable-gpu', '--disable-software-rasterizer'],
    }),
  })
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 780 } })
    const errors = []
    await page.clock.install()
    const media = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.endsWith('.mp4')) media.push(request.url())
    })
    await page.route('**/*', (route) => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort())

    for (const [width, reducedMotion] of [[390, 'reduce'], [1280, 'no-preference']]) {
      await page.setViewportSize({ width, height: 780 })
      await page.emulateMedia({ reducedMotion })
      await page.goto(base.href)
      const tour = page.locator('[data-tour]')
      const play = tour.getByRole('button', { name: 'Reproducir', exact: true })
      const stage = () => tour.locator('[data-tour-scene]:visible')
      const result = stage().locator('[data-tour-result]')
      const target = stage().locator('[data-tour-reveal]')
      assert.equal(await stage().count(), 1)
      await page.clock.runFor(4000)
      assert.equal(await result.isVisible(), false, 'No debe reproducirse hasta pulsar')
      await target.press('Enter')
      assert.equal(await result.textContent(), 'Aceptado. Ya puedes preparar la visita.')
      assert.equal(await target.getAttribute('aria-pressed'), 'true')
      await target.press('Enter')
      assert.equal(await result.isVisible(), false)
      const animation = await stage().locator('figure').evaluate((el) => getComputedStyle(el).animationName)
      assert.equal(animation === 'none', reducedMotion === 'reduce')

      await play.click()
      await page.clock.runFor(700)
      assert.equal(await result.isVisible(), true)
      await page.clock.runFor(2800)
      assert.equal(await stage().getByRole('heading').textContent(), 'Encuentra la visita sin asignar')
      const pause = tour.getByRole('button', { name: 'Pausar', exact: true })
      await pause.press('Escape')
      await page.clock.runFor(6500)
      assert.equal(await stage().getByRole('heading').textContent(), 'Encuentra la visita sin asignar')
      assert.equal(await play.isVisible(), true)
      await play.click()
      await page.clock.runFor(6900)
      await tour.getByRole('button', { name: 'Volver a reproducir' }).click()
      await pause.click()
      assert.equal(await stage().getByRole('heading').textContent(), 'Comprueba que lo han aceptado')

      await tour.getByRole('button', { name: 'Técnico', exact: true }).press('Enter')
      assert.equal(await stage().getByRole('heading').textContent(), 'Abre tu próxima visita')
      assert.equal(await tour.getByRole('button', { name: 'Oficina', exact: true }).getAttribute('aria-pressed'), 'false')
      for (const next of ['Parte', 'Visita']) {
        await tour.getByRole('button', { name: next, exact: true }).press('Enter')
        const screen = stage().locator('figure')
        await screen.locator('img').scrollIntoViewIfNeeded()
        await screen.locator('img').evaluate((el) => el.decode())
        const shotRect = await screen.boundingBox()
        const targetRect = await target.boundingBox()
        assert.ok(shotRect && targetRect && targetRect.y >= shotRect.y &&
          targetRect.y + targetRect.height <= shotRect.y + shotRect.height,
        'La zona de acción del móvil debe quedar dentro de la captura')
      }
      await tour.getByRole('button', { name: 'Siguiente', exact: true }).click()
      assert.equal(await stage().getByRole('heading').textContent(), 'Deja anotado lo que has hecho')
      await target.press('Enter')
      assert.equal(await result.textContent(), 'Guardado en la empresa. La oficina puede revisarlo.')
      await tour.getByRole('button', { name: 'Paso anterior' }).click()
      assert.equal(await stage().getByRole('heading').textContent(), 'Abre tu próxima visita')
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }
    assert.deepEqual(errors, [])
    assert.deepEqual(media, [])
  } finally {
    await browser.close()
  }
  console.log('Recorridos: 390/1280, sin autoplay, play/pausa/reinicio, resultado y roles por teclado, movimiento reducido y sin MP4.')
}

smoke().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
