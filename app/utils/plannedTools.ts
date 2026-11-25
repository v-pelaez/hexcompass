// Única lista de herramientas planeadas: la usan la home, los desplegables y la hoja del menú
export type ToolAudience = 'players' | 'gms'

export interface PlannedTool {
  id: string
  audience: ToolAudience
  // Claves i18n del nombre y de la descripción de una línea
  nameKey: string
  descriptionKey: string
}

function tool(id: string, audience: ToolAudience): PlannedTool {
  return { id, audience, nameKey: `tools.${id}.name`, descriptionKey: `tools.${id}.description` }
}

export const plannedTools: readonly PlannedTool[] = [
  tool('pointBuy', 'players'),
  tool('diceRoller', 'players'),
  tool('scaleConverter', 'players'),
  tool('encounterDifficulty', 'gms'),
  tool('travelSupplies', 'gms'),
  tool('tableGenerators', 'gms'),
  tool('initiativeConditions', 'gms'),
  tool('progressClocks', 'gms'),
]

export function toolsFor(audience: ToolAudience): PlannedTool[] {
  return plannedTools.filter(item => item.audience === audience)
}
