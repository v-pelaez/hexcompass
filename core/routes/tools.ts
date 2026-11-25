import type { CoverageLocale, SystemProfile } from '../validation/index.ts'

// Bloques de herramienta del perfil que generan páginas
export type ToolId = 'pointBuy' | 'encounter' | 'travel'

export interface ToolDefinition {
  id: ToolId
  // Slug localizado de la página de la herramienta
  slugs: Record<CoverageLocale, string>
}

// Comprobación de tipos: cada ToolId debe ser un bloque del perfil
export type ProfileToolBlock = Extract<keyof SystemProfile, ToolId>

export const TOOLS: readonly ToolDefinition[] = [
  { id: 'pointBuy', slugs: { en: 'point-buy-calculator', es: 'calculadora-point-buy' } },
  { id: 'encounter', slugs: { en: 'encounter-difficulty', es: 'dificultad-de-encuentro' } },
  { id: 'travel', slugs: { en: 'travel-calculator', es: 'calculadora-de-viaje' } },
]

// Herramientas sin sistema: viven en `/{slug}` y no llevan selector de sistema ni atribución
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
