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
]
