import type { CoverageLocale, LocaleCoverage, SystemProfile } from '../validation/index.ts'
import type { ProfileToolBlock, StandaloneToolDefinition, StandaloneToolId, ToolDefinition, ToolId } from './tools.ts'

export { buildLegacyRedirects, LEGACY_SYSTEM_IDS } from './legacy.ts'
export type { LegacyRedirect } from './legacy.ts'
export { STANDALONE_TOOLS, TOOLS } from './tools.ts'
export type { StandaloneToolDefinition, StandaloneToolId, ToolDefinition, ToolId } from './tools.ts'

export interface ToolRoute {
  tool: ToolId
  systemId: string
  locale: CoverageLocale
  // Relative to the base path; English has no prefix
  path: string
}

const LOCALES: readonly CoverageLocale[] = ['en', 'es']

// A language is only published with complete coverage (English always)
function isPublishable(locale: CoverageLocale, coverage: LocaleCoverage[]): boolean {
  if (locale === 'en') return true
  const entry = coverage.find((item) => item.locale === locale)
  return entry !== undefined && entry.percent >= 100
}

// Tool × system × language routes, driven by the data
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

// Routes of tools without a system × language, with the same coverage gate as profile tools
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
