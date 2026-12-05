// Pure logic of the initiative and condition tracker (without Vue or storage)

export type CombatantKind = 'pc' | 'npc'

// A condition: from the SRD dataset (`custom: false`, `ref` is its id) or free text (`ref` is the text)
export interface AppliedCondition {
  ref: string
  custom: boolean
  // Remaining rounds; without a value it lasts until removed by hand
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
  // In insertion order; the turn order comes from `sortOrder`
  combatants: Combatant[]
  round: number
  // Combatant whose turn it is; null until the encounter has started
  activeId: string | null
}

export const emptyEncounter = (): Encounter => ({ combatants: [], round: 1, activeId: null })

// Descending initiative; ties keep insertion order
export function sortOrder(combatants: readonly Combatant[]): Combatant[] {
  return combatants
    .map((combatant, index) => ({ combatant, index }))
    .sort((a, b) => b.combatant.initiative - a.combatant.initiative || a.index - b.index)
    .map(entry => entry.combatant)
}

// Subtracts one round from each timed condition and removes the expired ones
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

// Moves to the next turn: after the last one a round is added; a combatant's conditions count down when its turn starts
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

// If the active combatant is removed, the turn moves to the next one without counting down conditions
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

// Removes hit points without going below 0; does nothing if hp is not set
export function applyDamage(combatant: Combatant, amount: number): Combatant {
  if (combatant.hp === undefined) return combatant
  return { ...combatant, hp: clamp(combatant.hp - Math.abs(amount), combatant.maxHp) }
}

// Heals without exceeding maxHp (if any); does nothing if hp is not set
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
