// Única lista de herramientas: la usan la home, los desplegables y la hoja del menú
import { STANDALONE_TOOLS, TOOLS } from '~~/core/routes/tools'

export type ToolAudience = 'players' | 'gms'

// Enlace de una herramienta: de perfil (por sistema) o suelta
export type ToolTarget = { kind: 'profile', toolId: string } | { kind: 'standalone', toolId: string }

export interface PlannedTool {
  id: string
  audience: ToolAudience
  // Claves i18n del nombre y de la descripción de una línea
  nameKey: string
  descriptionKey: string
  target: ToolTarget
  // Cada ticket de herramienta activa la suya cuando existe su página
  available: boolean
}

// Sistema al que enlazan las herramientas de perfil desde la home y los menús
export const DEFAULT_SYSTEM_ID = 'dnd5e-2024'

function tool(id: string, audience: ToolAudience, target: ToolTarget, available = false): PlannedTool {
  return { id, audience, nameKey: `tools.${id}.name`, descriptionKey: `tools.${id}.description`, target, available }
}

export const plannedTools: readonly PlannedTool[] = [
  tool('pointBuy', 'players', { kind: 'profile', toolId: 'pointBuy' }, true),
  tool('diceRoller', 'players', { kind: 'standalone', toolId: 'dice' }, true),
  tool('scaleConverter', 'players', { kind: 'standalone', toolId: 'converter' }, true),
  tool('prices', 'players', { kind: 'standalone', toolId: 'prices' }, true),
  tool('encounterDifficulty', 'gms', { kind: 'profile', toolId: 'encounter' }, true),
  tool('travelSupplies', 'gms', { kind: 'profile', toolId: 'travel' }, true),
  tool('tableGenerators', 'gms', { kind: 'standalone', toolId: 'generators' }, true),
  tool('initiativeConditions', 'gms', { kind: 'standalone', toolId: 'initiative' }, true),
  tool('progressClocks', 'gms', { kind: 'standalone', toolId: 'clocks' }, true),
]

export function toolsFor(audience: ToolAudience): PlannedTool[] {
  return plannedTools.filter(item => item.audience === audience)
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
