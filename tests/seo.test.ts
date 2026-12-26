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

// Attribute of the first tag that matches the pattern
function tagAttr(source: string, tag: RegExp, attr: string): string | undefined {
  const match = tag.exec(source)
  return match ? new RegExp(`${attr}="([^"]*)"`).exec(match[0])?.[1] : undefined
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
      expect(tagAttr(page, /<meta property="og:image"[^>]*>/, 'content'), route).toMatch(new RegExp(`^${siteRoot}/`))
      expect(tagAttr(page, /<meta name="twitter:card"[^>]*>/, 'content'), route).toBe('summary_large_image')
    }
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
    ['/dice-roller', `Dice roller · ${siteConfig.brandName}`],
    ['/es/tirador-de-dados', `Lanzador de dados · ${siteConfig.brandName}`],
    ['/about', `About · ${siteConfig.brandName}`],
    ['/es/acerca-de', `Acerca de · ${siteConfig.brandName}`],
  ].filter(([route]) => expectedRoutes.includes(route!)))('%s has the branded title in the tab and social tags', (route, title) => {
    const page = html(route!)
    expect(/<title>([^<]*)<\/title>/.exec(page)?.[1]).toBe(title)
    expect(tagAttr(page, /<meta property="og:title"[^>]*>/, 'content')).toBe(title)
    expect(tagAttr(page, /<meta name="twitter:title"[^>]*>/, 'content')).toBe(title)
  })

  it('every page and the fallback pages load the analytics script exactly once', () => {
    const pages = [
      ...routes.map((route) => ({ name: route, source: html(route) })),
      ...['200.html', '404.html'].map((name) => ({ name, source: readFileSync(join(publicDir, name), 'utf8') })),
    ]
    for (const { name, source } of pages) {
      const tags = [...source.matchAll(/<script\b[^>]*>/g)].map((match) => match[0])
        .filter((tag) => tag.includes(siteConfig.analytics.scriptUrl))
      expect(tags.length, name).toBe(1)
      expect(tags[0], name).toContain(`src="${siteConfig.analytics.scriptUrl}"`)
      // defer would queue it ahead of the app's entry module, which then waits for the statistics server
      expect(tags[0], name).toMatch(/\sasync[\s>]/)
      expect(tags[0], name).not.toMatch(/\sdefer[\s>=]/)
      expect(tags[0], name).toContain('data-exclude-hash="true"')
      expect(tags[0], name).toContain('data-exclude-search="true"')
      expect(tags[0], name).toContain(`data-website-id="${siteConfig.analytics.websiteId}"`)
      expect(tags[0], name).toContain(`data-domains="${new URL(siteConfig.siteUrl).hostname}"`)
    }
  })

  it.each(['development', 'test'])('the %s configuration has no analytics script', async (envName) => {
    const config = await loadNuxtConfig({ cwd: root, envName })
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
