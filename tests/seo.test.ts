import { execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import { siteConfig } from '../site.config.ts'
import { buildPrerenderRoutes, publishedLocales } from '../scripts/site-routes.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const publicDir = join(root, '.output', 'public')
const siteRoot = `${siteConfig.siteUrl}${siteConfig.basePath}`.replace(/\/$/, '')

// Rutas de las páginas generadas, a partir de los index.html (200.html y 404.html no son páginas)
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

// Atributo de la primera etiqueta que cumple el patrón
function tagAttr(source: string, tag: RegExp, attr: string): string | undefined {
  const match = tag.exec(source)
  return match ? new RegExp(`${attr}="([^"]*)"`).exec(match[0])?.[1] : undefined
}

// Idiomas publicados con la misma lógica que el prerenderizado (el español exige cobertura completa)
const locales: string[] = publishedLocales()
const pageRoutes = locales.includes('es') ? ['/', '/about', '/es', '/es/acerca-de'] : ['/', '/about']
// Más las herramientas cuya página existe (profile y sueltas), que comparten la lógica del prerenderizado
const expectedRoutes = [...new Set([...pageRoutes, ...buildPrerenderRoutes()])].sort()
const expectedHreflang = [...locales, 'x-default'].sort()

let routes: string[] = []

describe('SEO del sitio generado', () => {
  beforeAll(() => {
    // Se genera siempre para no probar una salida obsoleta; sirve igual en local que en CI
    execSync('npm run generate', { cwd: root, stdio: 'pipe' })
    routes = generatedRoutes().sort()
  }, 600_000)

  it('genera las páginas esperadas', () => {
    expect(routes).toEqual(expectedRoutes)
  })

  it('cada página tiene título, descripción, canónica, hreflang y metas sociales', () => {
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
      expect(tagAttr(page, /<meta property="og:title"[^>]*>/, 'content'), route).toBeTruthy()
      expect(tagAttr(page, /<meta property="og:image"[^>]*>/, 'content'), route).toMatch(new RegExp(`^${siteRoot}/`))
      expect(tagAttr(page, /<meta name="twitter:card"[^>]*>/, 'content'), route).toBe('summary_large_image')
    }
  })

  it('cada página enlaza los iconos bajo la base y los ficheros existen', () => {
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

  it('la portada incluye JSON-LD WebSite con el nombre de la marca', () => {
    const page = html('/')
    expect(page).toContain('"@type":"WebSite"')
    expect(page).toContain(`"name":"${siteConfig.brandName}"`)
  })

  it('el sitemap lista exactamente las rutas generadas', () => {
    const sitemap = readFileSync(join(publicDir, 'sitemap.xml'), 'utf8')
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]).sort()
    expect(locs).toEqual(routes.map(absolute).sort())
  })

  it('el sitemap enlaza cada ruta con sus alternativas hreflang y x-default', () => {
    const sitemap = readFileSync(join(publicDir, 'sitemap.xml'), 'utf8')
    const blocks = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1] ?? '')
    expect(blocks.length).toBe(routes.length)
    for (const block of blocks) {
      const langs = [...block.matchAll(/<xhtml:link[^>]*hreflang="([^"]+)"/g)].map((match) => match[1]).sort()
      expect(langs, block).toEqual(expectedHreflang)
    }
  })

  it.skipIf(siteConfig.indexable)('con indexable false todas las páginas llevan noindex y robots lo prohíbe todo', () => {
    for (const route of routes) {
      expect(html(route), route).toContain('<meta name="robots" content="noindex, nofollow">')
    }
    const robots = readFileSync(join(publicDir, 'robots.txt'), 'utf8')
    expect(robots).toContain('Disallow: /')
    expect(robots).not.toMatch(/^Allow:/m)
  })
})
