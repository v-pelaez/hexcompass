import type { CoverageLocale, LocaleCoverage, SystemProfile } from '../validation/index.ts'
import type { ProfileToolBlock, StandaloneToolDefinition, StandaloneToolId, ToolDefinition, ToolId } from './tools.ts'

export { STANDALONE_TOOLS, TOOLS } from './tools.ts'
export type { StandaloneToolDefinition, StandaloneToolId, ToolDefinition, ToolId } from './tools.ts'

export interface ToolRoute {
  tool: ToolId
  systemId: string
  locale: CoverageLocale
  // Relativa a la ruta base; el inglés no lleva prefijo
  path: string
}

const LOCALES: readonly CoverageLocale[] = ['en', 'es']

// Un idioma solo se publica con cobertura completa (el inglés siempre)
function isPublishable(locale: CoverageLocale, coverage: LocaleCoverage[]): boolean {
  if (locale === 'en') return true
  const entry = coverage.find((item) => item.locale === locale)
  return entry !== undefined && entry.percent >= 100
}

// Rutas de herramienta × sistema × idioma, dirigidas por los datos
export function buildToolRoutes(
  profiles: SystemProfile[],
  tools: readonly ToolDefinition[],
  coverage: LocaleCoverage[],
): ToolRoute[] {
  const routes: ToolRoute[] = []
  for (const locale of LOCALES) {
    if (!isPublishable(locale, coverage)) continue
    const prefix = locale === 'en' ? '' : `/${locale}`
    for (const profile of profiles) {
      for (const tool of tools) {
        const block: ProfileToolBlock = tool.id
        if (profile[block] === undefined) continue
        routes.push({ tool: tool.id, systemId: profile.id, locale, path: `${prefix}/${profile.id}/${tool.slugs[locale]}` })
      }
    }
  }
  return routes
}

export interface StandaloneRoute {
  tool: StandaloneToolId
  locale: CoverageLocale
  path: string
}

// Rutas de herramientas sin sistema × idioma, con la misma puerta de cobertura que las de perfil
export function buildStandaloneRoutes(
  tools: readonly StandaloneToolDefinition[],
  coverage: LocaleCoverage[],
): StandaloneRoute[] {
  const routes: StandaloneRoute[] = []
  for (const locale of LOCALES) {
    if (!isPublishable(locale, coverage)) continue
    const prefix = locale === 'en' ? '' : `/${locale}`
    for (const tool of tools) {
      routes.push({ tool: tool.id, locale, path: `${prefix}/${tool.slugs[locale]}` })
    }
  }
  return routes
}
