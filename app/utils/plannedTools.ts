// The single list of tools: used by the home page and the tools menu
import { STANDALONE_TOOLS, TOOLS } from '~~/core/routes/tools'

import type { IconName } from '~/utils/icons'

export type ToolAudience = 'players' | 'gms' | 'both'
export type ToolFilterValue = 'all' | 'players' | 'gms'

// What a tool is used for; the home page and the menus group tools by it
export type ToolCategory = 'live' | 'prep' | 'character'

// Categories in display order
export const TOOL_CATEGORIES: readonly ToolCategory[] = ['live', 'prep', 'character']

export type CategoryFilterValue = 'all' | ToolCategory

export const CATEGORY_ICONS: Record<ToolCategory, IconName> = { live: 'zap', prep: 'compass', character: 'players' }

// Link of a tool: profile-based (per system) or standalone
export type ToolTarget = { kind: 'profile', toolId: string } | { kind: 'standalone', toolId: string }

export interface PlannedTool {
  id: string
  audience: ToolAudience
  category: ToolCategory
  icon: IconName
  // i18n keys of the name and of the one-line description
  nameKey: string
  descriptionKey: string
  target: ToolTarget
  // Each tool is switched on once its page exists
  available: boolean
}

// System that profile tools link to from the home page and the menus
export const DEFAULT_SYSTEM_ID = '5e-2024'

function tool(id: string, audience: ToolAudience, category: ToolCategory, icon: IconName, target: ToolTarget, available = false): PlannedTool {
  return { id, audience, category, icon, nameKey: `tools.${id}.name`, descriptionKey: `tools.${id}.description`, target, available }
}

export const plannedTools: readonly PlannedTool[] = [
  tool('pointBuy', 'players', 'character', 'pointBuy', { kind: 'profile', toolId: 'pointBuy' }, true),
  tool('diceRoller', 'both', 'live', 'dice', { kind: 'standalone', toolId: 'dice' }, true),
  tool('scaleConverter', 'both', 'live', 'scale', { kind: 'standalone', toolId: 'converter' }, true),
  tool('prices', 'both', 'prep', 'prices', { kind: 'standalone', toolId: 'prices' }, true),
  tool('encounterDifficulty', 'gms', 'prep', 'encounter', { kind: 'profile', toolId: 'encounter' }, true),
  tool('travelSupplies', 'gms', 'prep', 'travel', { kind: 'profile', toolId: 'travel' }, true),
  tool('tableGenerators', 'gms', 'prep', 'generators', { kind: 'standalone', toolId: 'generators' }, true),
  tool('initiativeConditions', 'gms', 'live', 'initiative', { kind: 'standalone', toolId: 'initiative' }, true),
  tool('progressClocks', 'gms', 'live', 'clocks', { kind: 'standalone', toolId: 'clocks' }, true),
]

// All tools, or those for one audience plus those for both
export function toolsFor(filter: ToolFilterValue): PlannedTool[] {
  if (filter === 'all') return [...plannedTools]
  return plannedTools.filter(item => item.audience === filter || item.audience === 'both')
}

// Tools grouped by category, in display order and keeping the input order; empty categories are left out
export function groupToolsByCategory(tools: PlannedTool[]): { category: ToolCategory, tools: PlannedTool[] }[] {
  return TOOL_CATEGORIES
    .map(category => ({ category, tools: tools.filter(item => item.category === category) }))
    .filter(group => group.tools.length > 0)
}

// Home catalogue: both filters combined, ordered by category and then by the input order
export function catalogueTools(audience: ToolFilterValue, category: CategoryFilterValue): PlannedTool[] {
  return groupToolsByCategory(toolsFor(audience))
    .filter(group => category === 'all' || group.category === category)
    .flatMap(group => group.tools)
}

// Path of the tool in a language (English without prefix); undefined if there is no slug
export function plannedToolPath(item: PlannedTool, locale: string): string | undefined {
  const lang = locale === 'es' ? 'es' : 'en'
  const prefix = lang === 'en' ? '' : `/${lang}`
  if (item.target.kind === 'standalone') {
    const slug = STANDALONE_TOOLS.find(def => def.id === item.target.toolId)?.slugs[lang]
    return slug ? `${prefix}/${slug}` : undefined
  }
  const slug = TOOLS.find(def => def.id === item.target.toolId)?.slugs[lang]
  return slug ? `${prefix}/${DEFAULT_SYSTEM_ID}/${slug}` : undefined
}
