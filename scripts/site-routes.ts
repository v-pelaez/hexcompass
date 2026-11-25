import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildStandaloneRoutes, buildToolRoutes, STANDALONE_TOOLS, TOOLS } from '../core/routes/index.ts'
import { computeCoverage, systemProfileSchema, type CoverageLocale, type DataDoc, type LocaleCoverage } from '../core/validation/index.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(join(root, file), 'utf8')) as unknown
}

function readDocs(dir: string): DataDoc[] {
  return readdirSync(join(root, 'data', dir))
    .filter((name) => name.endsWith('.json'))
    .map((name) => ({ file: `data/${dir}/${name}`, data: readJson(`data/${dir}/${name}`) }))
}

// Páginas estáticas de la interfaz por idioma (el inglés no lleva prefijo)
const PAGE_ROUTES = { en: ['/', '/about'], es: ['/es', '/es/acerca-de'] } as const

function loadCoverage(): LocaleCoverage[] {
  const docs = ['systems', 'generators', 'presets', 'recipes', 'pricing', 'conditions'].flatMap(readDocs)
  return computeCoverage(docs, { en: readJson('i18n/locales/en.json'), es: readJson('i18n/locales/es.json') })
}

// Idiomas publicados: el español solo con cobertura completa
export function publishedLocales(): CoverageLocale[] {
  const spanishReady = loadCoverage().some((entry) => entry.locale === 'es' && entry.percent >= 100)
  return spanishReady ? ['en', 'es'] : ['en']
}

// Una entrada del sitemap: su ruta y las alternativas por idioma (incluida ella misma)
export interface SitemapEntry {
  path: string
  alternates: { hreflang: string, path: string }[]
}

// Agrupa rutas por clave (herramienta y sistema) para que cada una enlace a su equivalente en el otro idioma
function groupEntries(routes: { key: string, locale: CoverageLocale, path: string }[]): SitemapEntry[] {
  const groups = new Map<string, { locale: CoverageLocale, path: string }[]>()
  for (const route of routes) groups.set(route.key, [...(groups.get(route.key) ?? []), route])
  return routes.map((route) => {
    const members = groups.get(route.key) ?? []
    const english = members.find((member) => member.locale === 'en')
    return {
      path: route.path,
      alternates: [
        ...members.map((member) => ({ hreflang: member.locale, path: member.path })),
        ...(english ? [{ hreflang: 'x-default', path: english.path }] : []),
      ],
    }
  })
}

// Rutas a prerenderizar: páginas fijas más las de herramientas; el español solo con cobertura completa
export function buildSitemapEntries(): SitemapEntry[] {
  const coverage = loadCoverage()
  const profiles = readDocs('systems').map((doc) => systemProfileSchema.parse(doc.data))
  const pages = publishedLocales().flatMap((locale) =>
    PAGE_ROUTES[locale].map((path, index) => ({ key: `page:${index}`, locale, path })))
  // Una herramienta de perfil solo se prerenderiza si existe su página (app/pages/[system]/<id>.vue o <slug en>.vue); si no, daría 404
  const profileTools = TOOLS.filter((tool) =>
    [tool.id, tool.slugs.en].some((name) => existsSync(join(root, 'app', 'pages', '[system]', `${name}.vue`))),
  )
  const toolRoutes = buildToolRoutes(profiles, profileTools, coverage).map((route) => ({ key: `${route.tool}:${route.systemId}`, locale: route.locale, path: route.path }))
  // Una herramienta suelta solo se prerenderiza si existe su página (app/pages/<id>.vue o <id>/index.vue)
  const standalone = STANDALONE_TOOLS.filter((tool) =>
    existsSync(join(root, 'app', 'pages', `${tool.id}.vue`)) || existsSync(join(root, 'app', 'pages', tool.id, 'index.vue')))
  const standaloneRoutes = buildStandaloneRoutes(standalone, coverage).map((route) => ({ key: route.tool, locale: route.locale, path: route.path }))
  return groupEntries([...pages, ...toolRoutes, ...standaloneRoutes])
}

// Rutas a prerenderizar: las mismas del sitemap
export function buildPrerenderRoutes(): string[] {
  return buildSitemapEntries().map((entry) => entry.path)
}
