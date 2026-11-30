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
    await page.clock.install()
    const errors = []
    const media = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.endsWith('.mp4')) media.push(request.url())
    })
    await page.route('**/*', (route) => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort())

    for (const [width, reducedMotion] of [[320, 'reduce'], [390, 'reduce'], [1280, 'no-preference']]) {
      await page.setViewportSize({ width, height: 780 })
      await page.emulateMedia({ reducedMotion })
      await page.goto(base.href)
      const tour = page.locator('[data-tour]')
      const play = tour.getByRole('button', { name: 'Reproducir', exact: true })
      const pause = tour.getByRole('button', { name: 'Pausar', exact: true })
      const stage = tour.locator('[data-tour-scene]:visible')
      const result = stage.locator('[data-tour-result]:visible')
      const target = stage.locator('[data-tour-target]:visible')
      const action = (name) => stage.getByRole('button', { name, exact: true })
      const pickStep = (name) => tour.getByRole('button', { name, exact: true }).press('Enter')
      const choose = (name) => action(name).press('Enter')
      const resultText = () => result.innerText()
      const targetInShot = () => page.waitForFunction(() => {
        const screen = document.querySelector('[data-tour-role]:not([hidden]) [data-tour-scene]:not([hidden]) [data-tour-screen]')
        const pointer = screen?.querySelector('[data-tour-target]:not([hidden])')
        if (!pointer || !screen) return false
        const p = pointer.getBoundingClientRect()
        const s = screen.getBoundingClientRect()
        return p.height >= 44 && p.top >= s.top - 1 && p.bottom <= s.bottom + 1
          && p.left >= s.left - 1 && p.right <= s.right + 1
      })

      await play.waitFor()
      assert.equal(await stage.count(), 1)
      await page.clock.runFor(4000)
      assert.equal(await result.count(), 0, 'No debe reproducirse hasta pulsar')
      await target.press('Enter')
      assert.match(await resultText(), /Filtra las propuestas.*2 presupuestos/s)
      assert.equal(await target.getAttribute('aria-pressed'), 'true')
      await choose('Ver el aceptado')
      assert.match(await resultText(), /Limpieza de zonas comunes.*Aceptado/s)
      await targetInShot()
      await target.press('Enter')
      assert.equal(await result.count(), 0)
      assert.equal(await action('Ver el aceptado').evaluate((element) => element === document.activeElement), true)
      const animation = await stage.locator('figure').evaluate((el) => getComputedStyle(el).animationName)
      assert.equal(animation === 'none', reducedMotion === 'reduce')

      await play.click()
      await page.clock.runFor(700)
      assert.match(await resultText(), /2 presupuestos/)
      await page.clock.runFor(1000)
      assert.match(await resultText(), /Ya puedes preparar la visita/)
      await page.clock.runFor(2500)
      assert.equal(await stage.getByRole('heading').textContent(), 'Del aviso a una fecha')
      await pause.press('Escape')
      await page.clock.runFor(6500)
      assert.equal(await stage.getByRole('heading').textContent(), 'Del aviso a una fecha')
      await play.click()
      await page.clock.runFor(11000)
      await tour.getByRole('button', { name: 'Volver a reproducir' }).click()
      await pause.click()
      assert.equal(await stage.getByRole('heading').textContent(), 'De enviado a aceptado')

      await pickStep('Agenda')
      await choose('Asignar una visita')
      assert.match(await resultText(), /Ana.*16:00/s)
      await targetInShot()
      await choose('Reprogramar')
      assert.match(await resultText(), /Hoy, 14:00.*Mañana, 10:00/s)
      await targetInShot()
      await pickStep('Facturas')
      await choose('Revisar borradores')
      assert.match(await resultText(), /Revisa el borrador antes de emitir/)
      await targetInShot()
      await choose('Ver pendientes')
      assert.match(await resultText(), /1.640,00.*1.160,00/s)
      await choose('Exportar CSV')
      assert.equal(await result.getByRole('link').getAttribute('href'), '#ejemplo-trimestre')
      await targetInShot()
      await choose('Registrar cobro')
      assert.match(await resultText(), /no cobra al cliente.*Saldo restante.*220,00/s)

      await tour.getByRole('button', { name: 'Técnico', exact: true }).press('Enter')
      assert.equal(await stage.getByRole('heading').textContent(), 'Abre tu próxima visita')
      assert.equal(await tour.getByRole('button', { name: 'Oficina', exact: true }).getAttribute('aria-pressed'), 'false')
      await choose('Cómo llegar')
      assert.match(await resultText(), /Google Maps.*Calle de la Muestra, 13/s)
      await targetInShot()
      await tour.getByRole('button', { name: 'Siguiente', exact: true }).click()
      assert.equal(await stage.getByRole('heading').textContent(), 'Deja el trabajo listo para revisar')
      await choose('Notas del técnico')
      assert.match(await resultText(), /Se revisaron filtros/)
      await targetInShot()
      await choose('Fotos de la visita')
      assert.match(await resultText(), /elegir una imagen.*Intervención en curso/s)
      assert.equal(await result.getByRole('img').count(), 1)
      await choose('Guardar parte')
      assert.match(await resultText(), /La oficina puede revisarlo.*Revisión.*1/s)
      await targetInShot()
      await tour.getByRole('button', { name: 'Paso anterior' }).click()
      assert.equal(await stage.getByRole('heading').textContent(), 'Abre tu próxima visita')
      const geometry = await page.evaluate(() => ({
        viewport: innerWidth,
        content: document.documentElement.scrollWidth,
        overflowing: [...document.querySelectorAll('body *')].flatMap((node) => {
          const rect = node.getBoundingClientRect()
          return rect.right > innerWidth + 1 ? [node.tagName + '.' + String(node.className) + ' ' + rect.right.toFixed()] : []
        }).slice(0, 20),
      }))
      assert.ok(geometry.content <= geometry.viewport, JSON.stringify(geometry))
    }
    assert.deepEqual(errors, [])
    assert.deepEqual(media, [])
  } finally {
    await browser.close()
  }
  console.log('Recorridos: 320/390/1280, 15 acciones, cambio de encuadre, recepción/CSV y guardado, teclado, pausa, movimiento reducido y sin MP4.')
}

smoke().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
