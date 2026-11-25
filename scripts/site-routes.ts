import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildToolRoutes, TOOLS } from '../core/routes/index.ts'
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
  const docs = ['systems', 'generators', 'presets'].flatMap(readDocs)
  return computeCoverage(docs, { en: readJson('i18n/locales/en.json'), es: readJson('i18n/locales/es.json') })
}

// Idiomas publicados: el español solo con cobertura completa
export function publishedLocales(): CoverageLocale[] {
  const spanishReady = loadCoverage().some((entry) => entry.locale === 'es' && entry.percent >= 100)
  return spanishReady ? ['en', 'es'] : ['en']
}

// Rutas a prerenderizar: páginas fijas más las de herramientas; el español solo con cobertura completa
export function buildPrerenderRoutes(): string[] {
  const coverage = loadCoverage()
  const profiles = readDocs('systems').map((doc) => systemProfileSchema.parse(doc.data))
  const pages = publishedLocales().flatMap((locale) => PAGE_ROUTES[locale])
  // Mientras no exista la página de herramienta (app/pages/[system]) no se prerenderiza: daría 404
  const toolPagesExist = existsSync(join(root, 'app', 'pages', '[system]'))
  const toolRoutes = toolPagesExist ? buildToolRoutes(profiles, TOOLS, coverage).map((route) => route.path) : []
  return [...pages, ...toolRoutes]
}
