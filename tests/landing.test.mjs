import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const home = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
const sector = await readFile(
  new URL('../dist/sectores/electricidad/index.html', import.meta.url),
  'utf8',
)

test('la landing utiliza la nueva marca y el dominio canónico', () => {
  assert.match(home, /<html lang="es"/)
  assert.match(home, /<title>Software para instalaciones y mantenimiento \| Menos Líos<\/title>/)
  assert.match(home, /rel="canonical" href="https:\/\/www\.menoslios\.com\/"/)
  assert.match(home, /property="og:site_name" content="Menos Líos"/)
  assert.match(
    home,
    /name="twitter:title" content="Software para instalaciones y mantenimiento \| Menos Líos"/,
  )
  assert.doesNotMatch(home, /Ábaco|PoolOps|MenosLios|Menos Lios|abaco-logo\.svg/)
  assert.doesNotMatch(home, /href="https:\/\/abaco\.doscientos\.es\//)
})

test('las páginas de sectores tienen metadatos propios', () => {
  assert.match(sector, /<title>[^<]+ \| Menos Líos<\/title>/)
  assert.match(
    sector,
    /rel="canonical" href="https:\/\/www\.menoslios\.com\/sectores\/electricidad"/,
  )
  assert.doesNotMatch(sector, /Ábaco|MenosLios|Menos Lios|abaco-logo\.svg/)
  assert.match(sector, /<h1[^>]*>Software de gestión para electricistas<\/h1>/)
  assert.match(
    sector,
    /Prepara presupuestos de instalaciones eléctricas, reparte avisos entre técnicos/,
  )
  assert.match(sector, /href="\/#precios"/)
  assert.match(sector, /<footer\b/)
  assert.match(sector, /Del aviso eléctrico al parte de intervención/)
  assert.match(sector, /Materiales y cableado/)
  assert.match(
    sector,
    /¿Puedo detallar los materiales eléctricos específicos utilizados en una avería\?/,
  )
  assert.doesNotMatch(sector, /14 días gratis|prueba gratuita/i)
})

test('los sectores sin comparativa se generan correctamente', async () => {
  const climatizacion = await readFile(
    new URL('../dist/sectores/climatizacion/index.html', import.meta.url),
    'utf8',
  )
  assert.match(
    climatizacion,
    /<title>Software para instaladores de climatización \| Menos Líos<\/title>/,
  )
  assert.doesNotMatch(climatizacion, /undefined/)
})

test('los CTA comerciales enlazan a la inscripción de la demo grupal', () => {
  for (const [html, minimum] of [
    [home, 5],
    [sector, 4],
  ]) {
    const links = [
      ...html.matchAll(
        /<a\b[^>]*href="https:\/\/cal\.com\/demo-grupal-de-menoslios"[^>]*>([\s\S]*?)<\/a>/g,
      ),
    ]
    assert.ok(links.length >= minimum)
    for (const [, content] of links) assert.match(content, /Reservar demo grupal/)
    assert.doesNotMatch(html, /href="https:\/\/abaco\.doscientos\.es\//)
  }
})

test('las preguntas frecuentes enlazan al contacto de Doscientos', () => {
  for (const html of [home, sector]) {
    assert.match(html, /href="https:\/\/doscientos\.es\/contact"[^>]*>Contacta con nosotros<\/a>/)
  }
})

test('la portada conserva el hero activo y sus secciones principales', () => {
  assert.match(home, /<main\b[^>]*id="contenido"/)
  assert.match(home, /<img\b[^>]*src="\/sectores\/instalacion\.avif"[^>]*fetchpriority="high"/)
  assert.doesNotMatch(home, /\/fondo\.mp4/)
  assert.match(home, /<h1[^>]*>Agenda, partes[\s\S]*?y facturas[\s\S]*?en una app\./)
  assert.equal((home.match(/<h1\b/g) ?? []).length, 1)
  assert.match(
    home,
    /El técnico completa el parte en el móvil con fotos y materiales\./,
  )
  assert.match(home, /href="#demo-producto"[^>]*>\s*Ver ejemplo/)
  assert.match(home, /id="sectores-title"[^>]*>¿A qué os dedicáis\?<\/h2>/)
  assert.match(home, /id="pricing-title"[^>]*>¿Cuánto cuesta Menos Líos\?<\/h2>/)
  assert.doesNotMatch(home, /<video\b[^>]*autoplay/)
  assert.match(home, /href="#contenido"[^>]*>Saltar al contenido/)
  assert.match(home, /<details\b[^>]*data-header-menu/)
  for (const step of [
    'Aceptar presupuesto',
    'Asignar visita',
    'Cerrar parte',
    'Registrar saldo recibido',
  ]) {
    assert.ok(home.includes(step), step)
  }
  for (const id of [
    'en-pantalla',
    'demo-producto',
    'ejemplos',
    'pasos',
    'sectores',
    'asistente',
    'integraciones',
    'precios',
    'preguntas',
  ]) {
    assert.match(home, new RegExp(`id="${id}"`))
  }
  assert.doesNotMatch(home, /Más piscinas/)
  assert.match(home, /<footer\b/)
})

test('el embudo separa alta, prueba interactiva y demo con el equipo', () => {
  const signup = /href="https:\/\/app\.menoslios\.com\/registro"[^>]*>\s*Crear mi cuenta/
  const cal = /href="https:\/\/cal\.com\/demo-grupal-de-menoslios"/
  const hero = home.match(/<section[^>]*aria-labelledby="hero-title"[\s\S]*?<\/section>/)?.[0]
  const interactive = home.match(/<section[^>]*id="demo-producto"[\s\S]*?<\/section>/)?.[0]
  const close = home.match(/<section[^>]*id="alta"[\s\S]*?<\/section>/)?.[0]
  assert.ok(hero && interactive && close)
  assert.doesNotMatch(hero, signup)
  assert.match(hero, /href="#demo-producto"[^>]*>\s*Ver ejemplo/)
  assert.match(hero, cal)
  assert.match(interactive, /sin registrarte/)
  for (const id of ['instalaciones', 'mantenimiento', 'limpieza']) {
    assert.ok(interactive.includes('data-demo-case="' + id + '"'))
  }
  assert.match(interactive, signup)
  assert.match(interactive, cal)
  assert.doesNotMatch(close, signup)
  assert.match(close, cal)
  assert.match(sector, signup)
  assert.ok(home.indexOf('id="demo-producto"') < home.indexOf('id="precios"'))
  assert.ok(home.indexOf('id="asistente"') < home.indexOf('id="precios"'))
  assert.ok(home.indexOf('id="preguntas"') < home.indexOf('id="alta"'))
  assert.doesNotMatch(
    home,
    /Elige usuarios y módulos|Antes de confirmar el pago|La sesión de puesta en marcha se reserva después/,
  )
  assert.match(home, /Si ya tienes los contactos en Excel o CSV, puedes importarlos/)
  assert.doesNotMatch(home, /Comprar ahora|últimas plazas|sin tarjeta/i)
})

test('Ir a mi panel enlaza al login normal en portada y sectores', () => {
  for (const page of [home, sector]) {
    const links = [
      ...page.matchAll(
        /<a\b[^>]*href="https:\/\/app\.menoslios\.com\/entrar"[^>]*>Ir a mi panel<\/a>/g,
      ),
    ]
    assert.ok(links.length >= 2)
    assert.doesNotMatch(page, /href="[^"]*superadmin/i)
  }
})

test('las capturas reales tienen un texto alternativo y un presupuesto de transferencia pequeño', async () => {
  for (const [file, width, height] of [
    ['agenda.webp', 1080, 760],
    ['presupuesto.webp', 1080, 760],
    ['parte-movil.webp', 390, 850],
    ['cobros.webp', 1080, 760],
    ['semana-tecnico.webp', 390, 850],
    ['facturas-trimestre.webp', 832, 615],
  ]) {
    const img = [...home.matchAll(/<img\b[^>]+>/g)]
      .map(([tag]) => tag)
      .find((tag) => tag.includes(`/producto/${file}`))
    assert.ok(img, file)
    assert.match(img, /alt="[^"]{24,}"/)
    assert.match(img, new RegExp(`width="${width}" height="${height}"`))
    const content = await readFile(new URL(`../dist/producto/${file}`, import.meta.url))
    assert.equal(content.toString('ascii', 8, 12), 'WEBP')
    assert.ok(content.length > 10_000 && content.length < 75_000, file)
  }
})

test('la portada y los sectores no repiten leyendas de las imágenes ni ejemplos', () => {
  for (const page of [home, sector]) {
    assert.doesNotMatch(
      page,
      /Pantallas? reales? (?:de [^<]+ )?con datos ficticios|Capturas de ejemplo\.|Ejemplos ilustrativos\.|En el móvil: Mi jornada, con una visita de ejemplo/i,
    )
  }
  assert.match(
    home,
    /<img[^>]*alt="Pantalla de Planificación con visitas ficticias y una visita sin persona ni equipo en Por resolver\."/,
  )
  assert.match(home, /Descargar CSV de ejemplo/)
})

test('los recorridos guiados usan capturas sin vídeo automático y conservan alternativa textual', () => {
  const tour = home.match(/<div[^>]*data-tour[\s>][\s\S]*?<\/noscript>/)?.[0]
  assert.ok(tour)
  assert.doesNotMatch(home, /<video\b|recorrido-(?:oficina|tecnico)\.mp4/)
  assert.match(tour, /data-tour-player hidden/)
  assert.match(tour, /id="tour-title"[^>]*>Del presupuesto al parte y al cobro<\/h3>/)
  assert.match(tour, /<noscript>[\s\S]*Desde la oficina[\s\S]*Desde el móvil del técnico/)
  assert.doesNotMatch(home, /El producto en pantalla|Leer el recorrido en texto/)
  assert.equal((tour.match(/data-tour-mode=/g) ?? []).length, 2)
  assert.equal((tour.match(/data-tour-scene=/g) ?? []).length, 5)
  assert.equal((tour.match(/data-tour-action=/g) ?? []).length, 15)
  assert.match(tour, /Anota el dinero ya recibido. Este paso no cobra al cliente./)
  assert.match(tour, /Guardado en la empresa. La oficina puede revisarlo./)
  assert.match(tour, /href="#demo-producto"/)
})

test('los siete sectores aparecen en su apartado sin repetir el bloque de enlaces', () => {
  assert.doesNotMatch(home, /Llévalo a tu oficio/)
  const sectores = home.match(/<section[^>]+id="sectores"[\s\S]*?<\/section>/)?.[0]
  assert.ok(sectores)
  for (const id of [
    'limpieza',
    'mantenimiento',
    'instalaciones',
    'reformas',
    'fontaneria',
    'climatizacion',
    'electricidad',
  ])
    assert.match(sectores, new RegExp(`href="/sectores/${id}"`))
})

test('la demo y los ejemplos secundarios son superficies independientes', () => {
  const demo = home.match(/<section[^>]+id="demo-producto"[\s\S]*?<\/section>/)?.[0]
  assert.ok(demo)
  assert.match(demo, /data-recorrido[^>]*aria-labelledby="demo-window-title"/)
  assert.match(demo, /id="demo-window-title"[^>]*>Ejemplo interactivo/)
  assert.doesNotMatch(demo, /id="ejemplo-(?:ruta|trimestre)"/)
  assert.match(
    home,
    /id="ejemplos"[\s\S]*?Agenda y facturas[\s\S]*?id="ejemplo-ruta"[\s\S]*?id="ejemplo-trimestre"/,
  )
})

test('el trabajo de campo se explica con una foto y una captura, sin repetir tarjetas', () => {
  const flow = home.match(/<section[^>]+id="pasos"[\s\S]*?<\/section>/)?.[0]
  assert.ok(flow)
  assert.match(flow, /El parte no espera a que vuelvas a la oficina/)
  assert.match(flow, /src="\/sectores\/instalacion\.avif"[^>]*alt="[^"]+"/)
  assert.match(flow, /src="\/producto\/mi-jornada\.webp"[^>]*alt="[^"]+"/)
  assert.match(flow, /En ruta[\s\S]+En la oficina/)
  assert.match(flow, /retoma el borrador en el mismo móvil/)
  assert.match(flow, /Registra el cobro al recibirlo/)
  assert.match(flow, /Reintenta el envío de fotos pendientes en el mismo dispositivo/)
  assert.doesNotMatch(flow, /cualquier dispositivo|cobra automátic[ao]/i)
})

test('pricing shows the base price and links to the full catalogue without trial claims', () => {
  assert.match(home, /data-pricing-endpoint="https:\/\/app\.menoslios\.com\/api\/public-pricing"/)
  const pricing = home.match(/<section[^>]+id="precios"[\s\S]*?<\/section>/)?.[0]
  assert.ok(pricing)
  assert.match(
    pricing,
    /href="https:\/\/app\.menoslios\.com\/precios"[^>]*>Configurar mi plan<\/a>/,
  )
  assert.match(pricing, />Desde<\/p>/)
  for (const feature of [
    'Incluido en la cuota base',
    '1 persona incluida',
    'plantillas, envío y aceptación en línea',
    'contratos recurrentes, visitas y partes',
    'Horario personal y solicitudes de ausencia',
    'cobros y contabilidad básica',
    'Permisos por rol y soporte por correo',
    'las personas adicionales y los módulos opcionales se contratan aparte',
  ])
    assert.ok(pricing.toLowerCase().includes(feature.toLowerCase()), feature)
  assert.doesNotMatch(
    pricing,
    /data-module-prices|data-seat-price|Módulos opcionales|Asistente de IA/,
  )
  assert.doesNotMatch(pricing, /\/registro|cal\.com|Crear mi empresa/)
  assert.doesNotMatch(home, /Prueba Gratuita|14 días gratis|>20€</i)
})

test('la demo se identifica en su marco sin avisos repetidos y conserva la lectura sin JavaScript', () => {
  assert.match(home, /href="#demo-producto"/)
  assert.doesNotMatch(home, /no se envían documentos ni se mueve dinero/i)
  assert.equal((home.match(/data-recorrido-panel[\s>]/g) ?? []).length, 4)
  assert.match(home, /Aceptar presupuesto/)
  assert.match(home, /data-recorrido-comprobacion/)
  assert.match(home, /Guardar borrador/)
  assert.match(home, /Registra un cobro recibido/)
})

test('los siete sectores conservan sus rutas y no ofrecen firmas legales ni cobros automáticos', async () => {
  const sectores = new Map([
    ['instalaciones', 'copia firmada a mano'],
    ['climatizacion', 'no sustituye la documentación reglamentaria'],
    ['electricidad', 'Del aviso eléctrico al parte de intervención'],
    ['fontaneria', 'si el cliente firma en papel'],
    ['reformas', 'facturación por hitos'],
    ['mantenimiento', 'no es un certificado oficial'],
    ['limpieza', 'registra cada cobro cuando lo recibas'],
  ])
  for (const [slug, texto] of sectores) {
    const html = await readFile(
      new URL(`../dist/sectores/${slug}/index.html`, import.meta.url),
      'utf8',
    )
    assert.ok(html.toLowerCase().includes(texto.toLowerCase()), slug)
    assert.ok(html.includes(`https://www.menoslios.com/sectores/${slug}`), slug)
    assert.doesNotMatch(
      html,
      /firma digital|parte certificado|certificación instantánea|cobro[s]? inmediato[s]?|cobro[s]? automátic[oa][s]?|14 días gratis/i,
      slug,
    )
  }
})

test('Lía presenta acciones disponibles y deja claro que las propuestas se revisan', () => {
  assert.match(home, /id="ai-title"[^>]*>Lía de Menos Líos<\/h2>/)
  assert.equal((home.match(/name="asistente-ejemplos"/g) ?? []).length, 3)
  for (const action of ['Preparar un presupuesto', 'Buscar un presupuesto', 'Redactar un parte'])
    assert.match(
      home,
      new RegExp(`<summary[^>]*>[^<]*<span[^>]*>\\d+<\\/span>${action}<\\/summary>`),
    )
  assert.match(home, /Desde el parte de la visita, Lía ordena tus notas/)
  assert.match(home, /Lía prepara la propuesta. Tú la revisas antes de guardar/)
  assert.match(home, /href="https:\/\/app\.menoslios\.com\/precios"[^>]*>\s*Ver precios y módulos/)
  assert.match(home, /id="integraciones"/)
  assert.match(home, /Google Calendar/)
  assert.match(home, /\/integraciones\/google-contacts-logo\.png/)
  assert.match(home, /Contactos de Google<\/h3>[\s\S]*?quieres añadir como clientes/)
  assert.doesNotMatch(home, /Conexión pendiente/)
  assert.match(home, /Microsoft Excel y CSV/)
  assert.match(home, /Importa contactos desde Excel/)
  assert.match(home, /Stripe<\/h3>[\s\S]*?Los cobros con Stripe aún no están activos/)
  for (const logo of ['google-calendar-logo', 'microsoft-excel-logo', 'stripe-logo'])
    assert.match(
      home,
      new RegExp(`<img src="/integraciones/${logo}\\.svg" alt="" width="26" height="26"`),
    )
})

test('el módulo de Lía separa la experiencia interna del conector para ChatGPT', () => {
  const pricing = home.match(/<section[^>]+id="precios"[\s\S]*?<\/section>/)?.[0] ?? ''
  const connector = home.match(/<article[^>]*id="lia-en-chatgpt"[^>]*>[\s\S]*?<\/article>/)?.[0] ?? ''
  assert.match(pricing, /Lía · Módulo opcional/)
  assert.match(pricing, /Sin coste adicional por el conector/)
  assert.match(pricing, /href="#lia-en-chatgpt"/)
  assert.match(connector, /Busca un cliente por nombre/)
  assert.match(connector, /Qué trabajos tenemos mañana/)
  assert.match(connector, /sin cambiar nada/)
  assert.match(connector, /permisos de administración en Menos Líos, Lía activa/)
  assert.match(connector, /espacio de ChatGPT que permita conectores personalizados/)
  assert.match(connector, /<code[^>]*>https:\/\/mcp\.menoslios\.com\/mcp<\/code>/)
  assert.doesNotMatch(home, /href="https:\/\/mcp\.menoslios\.com\/mcp"/)
})

test('la importación de materiales distingue los PDF en pruebas de las conexiones de cuenta', () => {
  const supplierDocuments =
    home.match(/<section[^>]*aria-labelledby="supplier-documents-title"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? ''
  assert.match(supplierDocuments, /Estamos probando/)
  assert.match(supplierDocuments, /revisas las líneas que se han leído y eliges qué guardar/)
  assert.match(supplierDocuments, /No necesitas conectar una cuenta del proveedor/)
  assert.match(supplierDocuments, /alt="OBRAMAT"[^>]*>\s*<\/dt>\s*<dd[^>]*>Presupuestos y facturas en PDF/)
  assert.match(supplierDocuments, /alt="Leroy Merlin"[^>]*>\s*<\/dt>\s*<dd[^>]*>Facturas en PDF emitidas por Leroy Merlin/)
})

test('Microsoft Excel y CSV usa el icono local con una única etiqueta accesible', async () => {
  const article =
    [...home.matchAll(/<article[^>]*>[\s\S]*?<\/article>/g)].find(([markup]) =>
      markup.includes('>Microsoft Excel y CSV</h3>'),
    )?.[0] ?? ''
  assert.match(
    article,
    /<img src="\/integraciones\/microsoft-excel-logo\.svg" alt="" width="26" height="26"/,
  )
  assert.doesNotMatch(article, /<svg|https?:\/\//)
  const icon = await readFile(
    new URL('../dist/integraciones/microsoft-excel-logo.svg', import.meta.url),
    'utf8',
  )
  assert.match(icon, /^<svg\b/)
  assert.match(icon, /viewBox="0 0 2000 2000"/)
  assert.ok(icon.length < 4000)
})

test('los precios tienen periodicidad accesible y no llevan importes estáticos', () => {
  for (const [key, label] of [
    ['monthly', 'Mensual'],
    ['yearly', 'Anual'],
  ]) {
    assert.match(home, new RegExp(`data-billing="${key}"[^>]*>${label}<`))
  }
  assert.match(home, /aria-pressed="false" data-billing="monthly"/)
  assert.match(home, /aria-pressed="true" data-billing="yearly"/)
  assert.match(home, /data-base-amount><\/span>/)
  assert.match(home, /data-base-unit>\/mes<\/span>/)
  assert.doesNotMatch(home, /<summary[^>]*>Detalles de pago<\/summary>/)
  assert.match(home, /<p[^>]* data-payment-charge><\/p>/)
  assert.match(home, /data-price-savings hidden><\/p>/)
  assert.match(home, /Consulta el precio del plan base en el catálogo/)
})

test('la portada carga Onest local y enlaza las dos escenas con datos de ejemplo', async () => {
  assert.match(home, /<link rel="preload" href="\/fonts\/onest-latin\.woff2" as="font"/)
  const font = await readFile(new URL('../dist/fonts/onest-latin.woff2', import.meta.url))
  assert.equal(font.toString('ascii', 0, 4), 'wOF2')
  assert.ok(font.length < 40_000)
  assert.match(home, /href="#ejemplo-ruta"/)
  assert.match(home, /href="#ejemplo-trimestre"/)
  assert.match(home, /download="menos-lios-ejemplo-t2.csv"/)
  assert.match(home, /download="menos-lios-ejemplo-t1.csv"/)
  assert.match(home, /30 o 60 días/)
})
