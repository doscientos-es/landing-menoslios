import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import test from 'node:test'

const origin = 'https://www.menoslios.com'
const sectors = [
  'climatizacion',
  'electricidad',
  'fontaneria',
  'instalaciones',
  'limpieza',
  'mantenimiento',
  'reformas',
]
const routes = [
  '/',
  '/mcp',
  ...sectors.map((sector) => `/sectores/${sector}`),
  '/aviso-legal',
  '/privacidad',
  '/privacidad-mcp',
  '/condiciones-mcp',
  '/cookies',
]
const dist = (path) => new URL(`../dist${path}`, import.meta.url)
const readRoute = (path) =>
  readFile(dist(path === '/' ? '/index.html' : path + '/index.html'), 'utf8')
const schema = (html) =>
  JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1] ?? 'null')
const graph = (html) => schema(html)?.['@graph'] ?? []
const findSchema = (items, type) => items.find((item) => item['@type'] === type)
const description = (html) => html.match(/<meta name="description" content="([^"]+)"/)?.[1]

test('el sitemap tiene todas las rutas reales y robots no reescribe protecciones de CDN', async () => {
  const xml = await readFile(dist('/sitemap.xml'), 'utf8')
  assert.match(xml, /sitemaps\.org\/schemas\/sitemap\/0\.9/)
  assert.deepEqual(
    new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([_, u]) => u)),
    new Set(routes.map((path) => origin + path)),
  )
  const robots = await readFile(dist('/robots.txt'), 'utf8')
  assert.equal(robots.trim(), `Sitemap: ${origin}/sitemap.xml`)
})

test('cada página coincide con la URL canónica y tiene metadatos únicos', async () => {
  const pages = await Promise.all(routes.map(readRoute))
  const titles = new Set(),
    summaries = new Set()
  for (const [i, html] of pages.entries()) {
    const path = routes[i]
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1]
    const summary = description(html)
    assert.ok(title?.length && summary?.length && summary.length < 180, path)
    assert.match(html, /<html lang="es">/, path)
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1, path)
    assert.match(html, /<main\b[^>]*id="contenido"/, path)
    const structuredData = graph(html)
    assert.equal(structuredData.filter((item) => item['@type'] === 'WebPage').length, 1, path)
    assert.equal(findSchema(structuredData, 'WebPage')?.url, origin + path)
    assert.equal(findSchema(structuredData, 'WebSite')?.url, origin + '/')
    titles.add(title)
    summaries.add(summary)
    assert.ok(html.includes(`rel="canonical" href="${origin}${path}"`), path)
    assert.ok(html.includes(`property="og:url" content="${origin}${path}"`), path)
    const image = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1]
    assert.ok(image?.startsWith(`${origin}/producto/`), path)
    await access(dist(new URL(image).pathname))
    assert.doesNotMatch(html, /images\.unsplash\.com/)
  }
  assert.equal(titles.size, pages.length)
  assert.equal(summaries.size, pages.length)
})

test('las páginas publican entidades JSON-LD coherentes y preguntas visibles', async () => {
  const home = await readRoute('/')
  const homeSchema = schema(home)
  const homeGraph = graph(home)
  assert.equal(homeSchema['@context'], 'https://schema.org')
  assert.equal(
    findSchema(homeGraph, 'Organization')?.name,
    'Doscientos Desarrollo Tecnologico, S.L.',
  )
  assert.equal(findSchema(homeGraph, 'WebSite')?.url, origin + '/')
  const software = findSchema(homeGraph, 'SoftwareApplication')
  assert.equal(software?.name, 'Menos Líos')
  assert.equal(software?.applicationCategory, 'BusinessApplication')
  assert.equal(software?.operatingSystem, 'Web')
  assert.equal(findSchema(homeGraph, 'WebPage')?.mainEntity?.['@id'], software?.['@id'])
  const faq = findSchema(homeGraph, 'FAQPage')
  assert.equal(faq?.mainEntity.length, 7)
  assert.ok(home.includes(faq.mainEntity[0].name))
  assert.ok(home.includes(faq.mainEntity[0].acceptedAnswer.text))
  const heading = home.match(/<h1\b[^>]*>(.*?)<\/h1>/s)?.[1].replace(/<[^>]*>/g, '').trim()
  assert.equal(heading, 'Agenda, partes y facturas en una app.')
  assert.match(home, /<title>Software para instalaciones y mantenimiento \| Menos Líos<\/title>/)
  assert.match(home, /<p[^>]*>Software de gestión para empresas de servicios<\/p>/)

  for (const sector of sectors) {
    const path = `/sectores/${sector}`
    assert.ok(home.includes(`href="${path}"`))
    const html = await readRoute(path)
    const items = graph(html)
    const breadcrumbs = findSchema(items, 'BreadcrumbList')
    assert.equal(breadcrumbs['@type'], 'BreadcrumbList')
    assert.deepEqual(
      breadcrumbs.itemListElement.map((item) => item.item),
      [origin + '/', origin + path],
    )
    assert.equal(findSchema(items, 'WebPage')?.about?.['@id'], software?.['@id'])
    assert.ok(findSchema(items, 'FAQPage')?.mainEntity.length > 0)
    assert.match(html, /aria-label="Ruta de navegación"/)
    assert.ok(
      [...html.matchAll(/href="\/sectores\/([a-z]+)"/g)].filter(
        ([, id]) => id !== sector && sectors.includes(id),
      ).length >= 2,
    )
    assert.match(html, /href="\/([?]ejemplo=[a-z]+)?#demo-producto"/)
    assert.doesNotMatch(
      html,
      /para tu oficio|En tu día a día|Antes de empezar|Qué puedes ganar en orden/,
    )
  }
})
