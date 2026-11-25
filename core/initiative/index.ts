// Lógica pura del seguimiento de iniciativa y condiciones (sin Vue ni almacenamiento)

export type CombatantKind = 'pc' | 'npc'

// Una condición: del dataset SRD (`custom: false`, `ref` es su id) o de texto libre (`ref` es el texto)
export interface AppliedCondition {
  ref: string
  custom: boolean
  // Rondas restantes; sin valor dura hasta que se quite a mano
  rounds?: number
}

export interface Combatant {
  id: string
  name: string
  initiative: number
  hp?: number
  maxHp?: number
  kind: CombatantKind
  conditions: AppliedCondition[]
}

export interface Encounter {
  // En orden de inserción; el orden de turnos sale de `sortOrder`
  combatants: Combatant[]
  round: number
  // Combatiente al que le toca; null mientras no ha empezado
  activeId: string | null
}

export const emptyEncounter = (): Encounter => ({ combatants: [], round: 1, activeId: null })

// Iniciativa descendente; con empate se mantiene el orden de inserción
export function sortOrder(combatants: readonly Combatant[]): Combatant[] {
  return combatants
    .map((combatant, index) => ({ combatant, index }))
    .sort((a, b) => b.combatant.initiative - a.combatant.initiative || a.index - b.index)
    .map(entry => entry.combatant)
}

// Resta una ronda a cada condición con duración y quita las que se agotan
export function tickConditions(conditions: readonly AppliedCondition[]): AppliedCondition[] {
  const out: AppliedCondition[] = []
  for (const condition of conditions) {
    if (condition.rounds === undefined) {
      out.push({ ...condition })
    } else if (condition.rounds - 1 > 0) {
      out.push({ ...condition, rounds: condition.rounds - 1 })
    }
  }
  return out
}

// Pasa al siguiente turno: tras el último suma una ronda; al empezar el turno cuentan atrás sus condiciones
export function nextTurn(encounter: Encounter): Encounter {
  const order = sortOrder(encounter.combatants)
  if (order.length === 0) return encounter
  const index = order.findIndex(combatant => combatant.id === encounter.activeId)
  const wraps = index >= 0 && index === order.length - 1
  const next = order[index < 0 ? 0 : (index + 1) % order.length]!
  return {
    round: wraps ? encounter.round + 1 : encounter.round,
    activeId: next.id,
    combatants: encounter.combatants.map(combatant =>
      combatant.id === next.id ? { ...combatant, conditions: tickConditions(combatant.conditions) } : combatant),
  }
}

export function addCombatant(encounter: Encounter, combatant: Combatant): Encounter {
  return { ...encounter, combatants: [...encounter.combatants, combatant] }
}

// Si se quita al combatiente activo, el turno pasa al siguiente sin descontar condiciones
export function removeCombatant(encounter: Encounter, id: string): Encounter {
  const order = sortOrder(encounter.combatants)
  const index = order.findIndex(combatant => combatant.id === id)
  const remaining = encounter.combatants.filter(combatant => combatant.id !== id)
  if (index < 0) return encounter
  let activeId = encounter.activeId
  let round = encounter.round
  if (id === encounter.activeId) {
    const rest = order.filter(combatant => combatant.id !== id)
    activeId = rest.length === 0 ? null : (rest[index] ?? rest[0])!.id
    if (rest.length > 0 && index >= rest.length) round += 1
  }
  return { combatants: remaining, round, activeId }
}

export function editCombatant(encounter: Encounter, id: string, patch: Partial<Omit<Combatant, 'id'>>): Encounter {
  return {
    ...encounter,
    combatants: encounter.combatants.map(combatant => (combatant.id === id ? { ...combatant, ...patch } : combatant)),
  }
}

const clamp = (value: number, max: number | undefined) => Math.max(0, max === undefined ? value : Math.min(value, max))

// Quita puntos de golpe sin bajar de 0; sin hp definido no hace nada
export function applyDamage(combatant: Combatant, amount: number): Combatant {
  if (combatant.hp === undefined) return combatant
  return { ...combatant, hp: clamp(combatant.hp - Math.abs(amount), combatant.maxHp) }
}

// Cura sin pasar de maxHp (si lo hay); sin hp definido no hace nada
export function applyHeal(combatant: Combatant, amount: number): Combatant {
  if (combatant.hp === undefined) return combatant
  return { ...combatant, hp: clamp(combatant.hp + Math.abs(amount), combatant.maxHp) }
}

export function addCondition(combatant: Combatant, condition: AppliedCondition): Combatant {
  const rest = combatant.conditions.filter(item => !(item.ref === condition.ref && item.custom === condition.custom))
  return { ...combatant, conditions: [...rest, condition] }
}

export function removeCondition(combatant: Combatant, ref: string, custom: boolean): Combatant {
  return { ...combatant, conditions: combatant.conditions.filter(item => !(item.ref === ref && item.custom === custom)) }
}
