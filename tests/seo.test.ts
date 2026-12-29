import { execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadNuxtConfig } from 'nuxt/kit'
import { beforeAll, describe, expect, it } from 'vitest'
import { siteConfig } from '../site.config.ts'
import { buildLegacyToolRedirects, buildPrerenderRoutes, publishedLocales } from '../scripts/site-routes.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const publicDir = join(root, '.output', 'public')
const siteRoot = `${siteConfig.siteUrl}${siteConfig.basePath}`.replace(/\/$/, '')

// Paths of the generated pages, taken from the index.html files (200.html and 404.html are not pages)
function generatedRoutes(dir = publicDir): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === '_nuxt' || entry.name === '_i18n' ? [] : generatedRoutes(full)
    if (entry.name !== 'index.html') return []
    const folder = relative(publicDir, dirname(full)).split(sep).join('/')
    return [folder === '' ? '/' : `/${folder}`]
  })
}

function html(route: string): string {
  const file = route === '/' ? 'index.html' : `${route.slice(1)}/index.html`
  return readFileSync(join(publicDir, file), 'utf8')
}

function absolute(route: string): string {
  return `${siteRoot}${route === '/' ? '' : route}`
}

function decodeHtml(value: string): string {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&#x27;', "'")
}

// Attribute of the first tag that matches the pattern
function tagAttr(source: string, tag: RegExp, attr: string): string | undefined {
  const match = tag.exec(source)
  const raw = match ? new RegExp(`${attr}="([^"]*)"`).exec(match[0])?.[1] : undefined
  return raw !== undefined ? decodeHtml(raw) : undefined
}

function pageTitle(source: string): string | undefined {
  const raw = /<title>([^<]*)<\/title>/.exec(source)?.[1]
  return raw !== undefined ? decodeHtml(raw) : undefined
}

// Published languages with the same logic as prerendering (Spanish requires complete coverage)
const locales: string[] = publishedLocales()
const pageRoutes = locales.includes('es') ? ['/', '/about', '/es', '/es/acerca-de'] : ['/', '/about']
// Plus the tools whose page exists (profile and standalone), which share the prerendering logic
const expectedRoutes = [...new Set([...pageRoutes, ...buildPrerenderRoutes()])].sort()
const expectedHreflang = [...locales, 'x-default'].sort()
// Former paths are generated as redirects, not as pages
const redirects = buildLegacyToolRedirects()
const redirectSources = new Set(redirects.map((redirect) => redirect.from))

let routes: string[] = []

// Always generates, so as not to test stale output; works the same locally and in CI
beforeAll(() => {
  // Vitest sets NODE_ENV=test, which the build would inherit instead of being a production one
  execSync('npm run generate', { cwd: root, stdio: 'pipe', env: { ...process.env, NODE_ENV: 'production' } })
  routes = generatedRoutes().filter((route) => !redirectSources.has(route)).sort()
}, 600_000)

// Checked here because this file already generates the site: a second generation running in
// parallel would write over the same output folder
describe('3D dice assets of the generated site', () => {
  it.each([
    'ammo/ammo.wasm.wasm',
    'themes/default/default.json',
    'themes/default/theme.config.json',
    'themes/default/diffuse-dark.png',
    'themes/default/diffuse-light.png',
    'themes/default/normal.png',
    'themes/default/specular.jpg',
    'LICENSE',
  ])('includes dice-box/%s', (file) => {
    expect(existsSync(join(publicDir, 'dice-box', file))).toBe(true)
  })

  // The package's own install script is an interactive prompt that, left unanswered,
  // copies the same files into public/assets/
  it('keeps the dice-box install script denied', () => {
    const manifest: { allowScripts?: Record<string, boolean> } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
    expect(manifest.allowScripts?.['@3d-dice/dice-box']).toBe(false)
  })
})

describe('SEO of the generated site', () => {
  it('generates the expected pages', () => {
    expect(routes).toEqual(expectedRoutes)
  })

  it('every former path is a redirect to a generated page, under the base', () => {
    expect(redirects.length).toBeGreaterThan(0)
    for (const { from, to } of redirects) {
      expect(html(from), from).toContain(`<meta http-equiv="refresh" content="0; url=${siteConfig.basePath}${to.slice(1)}">`)
      expect(routes, from).toContain(to)
    }
  })

  it('every page has title, description, canonical, hreflang and social metas', () => {
    for (const route of routes) {
      const page = html(route)
      expect(page, route).toMatch(/<title>[^<]+<\/title>/)
      expect(tagAttr(page, /<meta name="description"[^>]*>/, 'content'), route).toBeTruthy()
      expect(tagAttr(page, /<link rel="canonical"[^>]*>/, 'href'), route).toBe(absolute(route))
      const alternates = Object.fromEntries(
        [...page.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((match) => [match[1], match[2]]),
      )
      expect(Object.keys(alternates).sort(), route).toEqual(expectedHreflang)
      expect(alternates['x-default'], route).toBe(alternates.en)
      // Every alternate points to a generated page, written exactly as its own canonical
      for (const href of Object.values(alternates)) expect(routes.map(absolute), route).toContain(href)
      expect(tagAttr(page, /<meta property="og:url"[^>]*>/, 'content'), route).toBe(absolute(route))
      expect(tagAttr(page, /<meta property="og:title"[^>]*>/, 'content'), route).toBeTruthy()
      const ogImage = tagAttr(page, /<meta property="og:image"[^>]*>/, 'content')
      expect(ogImage, route).toMatch(new RegExp(`^${siteRoot}/.*\\.png$`))
      expect(tagAttr(page, /<meta property="og:image:type"[^>]*>/, 'content'), route).toBe('image/png')
      expect(tagAttr(page, /<meta property="og:image:width"[^>]*>/, 'content'), route).toBe('1200')
      expect(tagAttr(page, /<meta property="og:image:height"[^>]*>/, 'content'), route).toBe('630')
      expect(tagAttr(page, /<meta name="twitter:card"[^>]*>/, 'content'), route).toBe('summary_large_image')
      expect(tagAttr(page, /<meta name="twitter:image"[^>]*>/, 'content'), route).toBe(ogImage)
    }
  })

  it('serves the Open Graph preview as a valid 1200x630 PNG asset', () => {
    const ogImage = tagAttr(html('/'), /<meta property="og:image"[^>]*>/, 'content')!
    const assetName = ogImage.slice(`${siteRoot}/`.length)
    const assetPath = join(publicDir, assetName)
    expect(existsSync(assetPath), assetName).toBe(true)
    const header = readFileSync(assetPath).subarray(0, 24)
    // PNG signature (8 bytes) + IHDR length/type (8 bytes) + width (4 bytes BE) + height (4 bytes BE)
    expect(header.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    expect(header.readUInt32BE(16)).toBe(1200)
    expect(header.readUInt32BE(20)).toBe(630)
  })

  it('every page links the icons under the base and the files exist', () => {
    const expected = [
      { rel: 'icon', href: `${siteConfig.basePath}favicon.svg`, file: 'favicon.svg' },
      { rel: 'icon', href: `${siteConfig.basePath}favicon.ico`, file: 'favicon.ico' },
      { rel: 'apple-touch-icon', href: `${siteConfig.basePath}apple-touch-icon.png`, file: 'apple-touch-icon.png' },
    ]
    for (const route of routes) {
      const page = html(route)
      for (const icon of expected) {
        const links = [...page.matchAll(/<link[^>]*>/g)]
          .map((match) => match[0])
          .filter((tag) => tag.includes(`rel="${icon.rel}"`) && tag.includes(`href="${icon.href}"`))
        expect(links.length, `${route} ${icon.href}`).toBeGreaterThan(0)
      }
    }
    for (const icon of expected) expect(existsSync(join(publicDir, icon.file)), icon.file).toBe(true)
  })

  it.each([
    ['/', `${siteConfig.brandName} — Tools for your tabletop games`],
    ['/es', `${siteConfig.brandName} — Herramientas para tu mesa de rol`],
    ['/dice-roller', `Tabletop RPG Dice Roller · ${siteConfig.brandName}`],
    ['/es/tirador-de-dados', `Lanzador de dados para juegos de rol · ${siteConfig.brandName}`],
    ['/5e-2014/point-buy-calculator', `D&D 5e (2014) Point Buy Calculator · ${siteConfig.brandName}`],
    ['/5e-2024/point-buy-calculator', `D&D 5e (2024) Point Buy Calculator · ${siteConfig.brandName}`],
    ['/es/5e-2024/calculadora-point-buy', `Calculadora de compra de puntos D&D 5e (2024) · ${siteConfig.brandName}`],
    ['/agnostic/point-buy-calculator', `System-Agnostic Point Buy Calculator · ${siteConfig.brandName}`],
    ['/5e-2014/encounter-difficulty', `D&D 5e (2014) Encounter Difficulty Calculator · ${siteConfig.brandName}`],
    ['/5e-2024/encounter-difficulty', `D&D 5e (2024) Encounter Difficulty Calculator · ${siteConfig.brandName}`],
    ['/es/5e-2024/dificultad-de-encuentro', `Calculadora de dificultad de encuentros D&D 5e (2024) · ${siteConfig.brandName}`],
    ['/5e-2014/travel-calculator', `D&D 5e (2014) Travel & Supplies Calculator · ${siteConfig.brandName}`],
    ['/es/agnostic/calculadora-de-viaje', `Calculadora de viaje y suministros agnóstica de sistema · ${siteConfig.brandName}`],
    ['/about', `About · ${siteConfig.brandName}`],
    ['/es/acerca-de', `Acerca de · ${siteConfig.brandName}`],
  ].filter(([route]) => expectedRoutes.includes(route!)))('%s has the branded title in the tab and social tags', (route, title) => {
    const page = html(route!)
    expect(pageTitle(page)).toBe(title)
    expect(tagAttr(page, /<meta property="og:title"[^>]*>/, 'content')).toBe(title)
    expect(tagAttr(page, /<meta name="twitter:title"[^>]*>/, 'content')).toBe(title)
  })

  it('every indexable route has a unique title and a valid, distinct description', () => {
    const seenTitles = new Map<string, string>()
    const seenDescriptions = new Map<string, string>()
    for (const route of routes) {
      const page = html(route)
      const title = pageTitle(page)
      const description = tagAttr(page, /<meta name="description"[^>]*>/, 'content')
      const ogDescription = tagAttr(page, /<meta property="og:description"[^>]*>/, 'content')
      const twitterDescription = tagAttr(page, /<meta name="twitter:description"[^>]*>/, 'content')

      expect(title, `${route} title`).toBeTruthy()
      expect(seenTitles.get(title!), `duplicate title "${title}" on ${route} and ${seenTitles.get(title!)}`).toBeUndefined()
      seenTitles.set(title!, route)

      expect(description, `${route} description`).toBeTruthy()
      expect(description!.length, `${route} description length`).toBeGreaterThanOrEqual(40)
      expect(ogDescription, `${route} og:description`).toBe(description)
      expect(twitterDescription, `${route} twitter:description`).toBe(description)
      expect(seenDescriptions.get(description!), `duplicate description on ${route} and ${seenDescriptions.get(description!)}`).toBeUndefined()
      seenDescriptions.set(description!, route)
    }
  })

  it('system-scoped tool routes include the system or edition in title and description', () => {
    for (const route of routes) {
      const match = /^\/(?:es\/)?(5e-2014|5e-2024|agnostic)\//.exec(route)
      if (!match) continue
      const systemId = match[1]!
      const isEs = route.startsWith('/es/')
      const page = html(route)
      const title = pageTitle(page) ?? ''
      const description = tagAttr(page, /<meta name="description"[^>]*>/, 'content') ?? ''

      if (systemId === '5e-2014') {
        expect(title, route).toContain('D&D 5e (2014)')
        expect(description, route).toContain('D&D 5e (2014)')
      } else if (systemId === '5e-2024') {
        expect(title, route).toContain('D&D 5e (2024)')
        expect(description, route).toContain('D&D 5e (2024)')
      } else {
        expect(title, route).toContain(isEs ? 'agnóstica de sistema' : 'System-Agnostic')
      }
    }
  })

  // The plugin adds the script at run time; load-analytics covers the tag itself
  it('no generated HTML has the analytics script and the client bundle adds it', () => {
    const files = readdirSync(publicDir, { recursive: true, encoding: 'utf8' })
    for (const file of files.filter((name) => name.endsWith('.html'))) {
      expect(readFileSync(join(publicDir, file), 'utf8'), file).not.toContain(siteConfig.analytics.scriptUrl)
    }
    const bundle = files.filter((name) => name.startsWith('_nuxt') && name.endsWith('.js'))
      .map((name) => readFileSync(join(publicDir, name), 'utf8')).join('')
    expect(bundle).toContain(siteConfig.analytics.scriptUrl)
    expect(bundle).toContain(siteConfig.analytics.websiteId)
    expect(bundle).toContain('data-exclude-search')
  })

  it.each([
    ['development', 0],
    ['test', 0],
    ['production', 1],
  ])('the %s configuration registers the analytics plugin %i times', async (envName, times) => {
    const config = await loadNuxtConfig({ cwd: root, envName })
    expect(config.plugins.filter((plugin) => String(plugin).includes('load-analytics'))).toHaveLength(times)
    expect(JSON.stringify(config.app.head)).not.toContain(siteConfig.analytics.scriptUrl)
  })

  it('the home page includes WebSite JSON-LD with the brand name', () => {
    const page = html('/')
    expect(page).toContain('"@type":"WebSite"')
    expect(page).toContain(`"name":"${siteConfig.brandName}"`)
  })

  it('the sitemap lists exactly the generated routes', () => {
    const sitemap = readFileSync(join(publicDir, 'sitemap.xml'), 'utf8')
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]).sort()
    expect(locs).toEqual(routes.map(absolute).sort())
  })

  it('the sitemap links each route with its hreflang and x-default alternates', () => {
    const sitemap = readFileSync(join(publicDir, 'sitemap.xml'), 'utf8')
    const blocks = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1] ?? '')
    expect(blocks.length).toBe(routes.length)
    for (const block of blocks) {
      const langs = [...block.matchAll(/<xhtml:link[^>]*hreflang="([^"]+)"/g)].map((match) => match[1]).sort()
      expect(langs, block).toEqual(expectedHreflang)
    }
  })

  it('is open to search engines: no page has noindex and robots allows everything', () => {
    for (const route of routes) {
      // Only the meta: the module's configuration, embedded in every page, also names "noindex"
      expect(tagAttr(html(route), /<meta name="robots"[^>]*>/, 'content'), route).toMatch(/^index, follow/)
    }
    const robots = readFileSync(join(publicDir, 'robots.txt'), 'utf8')
    expect(robots).toMatch(/^Allow: \/$/m)
    expect(robots).not.toMatch(/^Disallow:/m)
    expect(robots).toContain(`Sitemap: ${siteRoot}/sitemap.xml`)
  })
})
