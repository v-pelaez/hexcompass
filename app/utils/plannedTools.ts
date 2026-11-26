// Única lista de herramientas: la usan la home, los desplegables y la hoja del menú
import { STANDALONE_TOOLS, TOOLS } from '~~/core/routes/tools'

import type { IconName } from '~/utils/icons'

export type ToolAudience = 'players' | 'gms' | 'both'
export type ToolFilterValue = 'all' | 'players' | 'gms'

// Enlace de una herramienta: de perfil (por sistema) o suelta
export type ToolTarget = { kind: 'profile', toolId: string } | { kind: 'standalone', toolId: string }

export interface PlannedTool {
  id: string
  audience: ToolAudience
  icon: IconName
  // Claves i18n del nombre y de la descripción de una línea
  nameKey: string
  descriptionKey: string
  target: ToolTarget
  // Cada ticket de herramienta activa la suya cuando existe su página
  available: boolean
}

// Sistema al que enlazan las herramientas de perfil desde la home y los menús
export const DEFAULT_SYSTEM_ID = 'dnd5e-2024'

function tool(id: string, audience: ToolAudience, icon: IconName, target: ToolTarget, available = false): PlannedTool {
  return { id, audience, icon, nameKey: `tools.${id}.name`, descriptionKey: `tools.${id}.description`, target, available }
}

export const plannedTools: readonly PlannedTool[] = [
  tool('pointBuy', 'players', 'pointBuy', { kind: 'profile', toolId: 'pointBuy' }, true),
  tool('diceRoller', 'both', 'dice', { kind: 'standalone', toolId: 'dice' }, true),
  tool('scaleConverter', 'both', 'scale', { kind: 'standalone', toolId: 'converter' }, true),
  tool('prices', 'both', 'prices', { kind: 'standalone', toolId: 'prices' }, true),
  tool('encounterDifficulty', 'gms', 'encounter', { kind: 'profile', toolId: 'encounter' }, true),
  tool('travelSupplies', 'gms', 'travel', { kind: 'profile', toolId: 'travel' }, true),
  tool('tableGenerators', 'gms', 'generators', { kind: 'standalone', toolId: 'generators' }, true),
  tool('initiativeConditions', 'gms', 'initiative', { kind: 'standalone', toolId: 'initiative' }, true),
  tool('progressClocks', 'gms', 'clocks', { kind: 'standalone', toolId: 'clocks' }, true),
]

// Todas las herramientas, o las de una audiencia más las de ambas
export function toolsFor(filter: ToolFilterValue): PlannedTool[] {
  if (filter === 'all') return [...plannedTools]
  return plannedTools.filter(item => item.audience === filter || item.audience === 'both')
}

// Ruta de la herramienta en un idioma (el inglés sin prefijo); undefined si no hay slug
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
