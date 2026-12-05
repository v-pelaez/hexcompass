import type { CoverageLocale, SystemProfile } from '../validation/index.ts'

// Profile tool blocks that generate pages
export type ToolId = 'pointBuy' | 'encounter' | 'travel'

export interface ToolDefinition {
  id: ToolId
  // Localized slug of the tool's page
  slugs: Record<CoverageLocale, string>
}

// Type check: every ToolId must be a block of the profile
export type ProfileToolBlock = Extract<keyof SystemProfile, ToolId>

export const TOOLS: readonly ToolDefinition[] = [
  { id: 'pointBuy', slugs: { en: 'point-buy-calculator', es: 'calculadora-point-buy' } },
  { id: 'encounter', slugs: { en: 'encounter-difficulty', es: 'dificultad-de-encuentro' } },
  { id: 'travel', slugs: { en: 'travel-calculator', es: 'calculadora-de-viaje' } },
]

// Tools without a system: they live at `/{slug}` and have no system selector or attribution
export type StandaloneToolId = 'prices' | 'generators' | 'dice' | 'initiative' | 'clocks' | 'converter'

export interface StandaloneToolDefinition {
  id: StandaloneToolId
  slugs: Record<CoverageLocale, string>
}

export const STANDALONE_TOOLS: readonly StandaloneToolDefinition[] = [
  { id: 'prices', slugs: { en: 'price-list', es: 'lista-de-precios' } },
  { id: 'generators', slugs: { en: 'table-generators', es: 'generadores-de-tablas' } },
  { id: 'dice', slugs: { en: 'dice-roller', es: 'tirador-de-dados' } },
  { id: 'initiative', slugs: { en: 'initiative-tracker', es: 'seguimiento-de-iniciativa' } },
  { id: 'clocks', slugs: { en: 'progress-clocks', es: 'relojes-de-progreso' } },
  { id: 'converter', slugs: { en: 'scale-converter', es: 'conversor-de-escala' } },
]
