import type { EncounterRules } from '../validation/index.ts'

export type { EncounterRules }

export interface PartyGroup { level: number, count: number }
// Un enemigo: por CR (tabla de XP del perfil) o con XP propia; `xp` manda sobre `cr`
export interface EnemyGroup { cr?: string, xp?: number, count: number }

export interface BandThreshold { id: string, value: number }

export interface EncounterResult {
  // 'none' = grupo vacío o sin enemigos: no hay nada que evaluar
  status: 'none' | 'evaluated'
  model: EncounterRules['model']
  totalXp: number
  // XP ajustada: con multiplicador en 2014; igual que la total en 2024
  adjustedXp: number
  // Multiplicador aplicado (siempre 1 en 2024 y en el resultado 'none')
  multiplier: number
  // Umbrales o presupuestos del grupo por dificultad, de menor a mayor
  thresholds: BandThreshold[]
  // Mayor dificultad alcanzada; null si no se alcanza la más baja
  band: string | null
  belowLowest: boolean
  // Se supera la dificultad más alta (no hay siguiente)
  aboveHighest: boolean
  // Siguiente dificultad y XP (ajustada) que falta para alcanzarla
  next: { id: string, xpNeeded: number } | null
}

// Guarda de exhaustividad: un modelo nuevo es error de tipos hasta que se trate
function assertNever(value: never): never {
  throw new Error(`Unhandled model: ${JSON.stringify(value)}`)
}

function validCount(count: number): number {
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
}

// Nivel acotado al rango de la tabla (claves numéricas de nivel)
function clampLevel(table: Record<string, unknown>, level: number): string {
  const levels = Object.keys(table).map(Number).sort((a, b) => a - b)
  const min = levels[0] ?? 1
  const max = levels[levels.length - 1] ?? min
  const safe = Number.isFinite(level) ? Math.floor(level) : min
  return String(Math.min(max, Math.max(min, safe)))
}

function partyThresholds(
  ids: string[],
  table: Record<string, Record<string, number>>,
  party: PartyGroup[],
): BandThreshold[] {
  return ids.map((id) => ({
    id,
    value: party.reduce((sum, group) => sum + validCount(group.count) * (table[clampLevel(table, group.level)]?.[id] ?? 0), 0),
  }))
}

// XP de un enemigo; undefined si no se puede resolver (CR desconocido o XP inválida)
function enemyXp(xpByCr: Record<string, number>, enemy: EnemyGroup): number | undefined {
  if (enemy.xp !== undefined) return Number.isFinite(enemy.xp) && enemy.xp >= 0 ? enemy.xp : undefined
  return enemy.cr === undefined ? undefined : xpByCr[enemy.cr]
}

function multiplierFor(rules: Extract<EncounterRules, { model: 'xp-thresholds-multiplier' }>, enemies: number, partySize: number): number {
  const range = rules.groupMultipliers.find((item) => enemies >= item.minEnemies && (item.maxEnemies === undefined || enemies <= item.maxEnemies))
  const base = range?.multiplier ?? 1
  const { smallParty, largeParty } = rules.partySizeAdjustment
  const steps = partySize < smallParty.fewerThan ? smallParty.steps : partySize >= largeParty.atLeast ? largeParty.steps : 0
  const ladder = rules.multiplierLadder
  const index = Math.max(0, ladder.indexOf(base))
  return ladder[Math.min(ladder.length - 1, Math.max(0, index + steps))] ?? base
}

function classify(thresholds: BandThreshold[], adjustedXp: number) {
  let reached = -1
  thresholds.forEach((item, index) => {
    if (adjustedXp >= item.value) reached = index
  })
  const top = thresholds[thresholds.length - 1]
  const upcoming = thresholds[reached + 1]
  return {
    band: thresholds[reached]?.id ?? null,
    belowLowest: reached < 0,
    aboveHighest: top !== undefined && adjustedXp > top.value,
    next: upcoming ? { id: upcoming.id, xpNeeded: upcoming.value - adjustedXp } : null,
  }
}

export function evaluateEncounter(rules: EncounterRules, party: PartyGroup[], enemies: EnemyGroup[]): EncounterResult {
  const ids = rules.difficulties.map((item) => item.id)
  const table = rules.model === 'xp-thresholds-multiplier' ? rules.thresholdsByLevel : rules.budgetByLevel
  const thresholds = partyThresholds(ids, table, party)
  const partySize = party.reduce((sum, group) => sum + validCount(group.count), 0)

  let totalXp = 0
  let enemyCount = 0
  for (const enemy of enemies) {
    const xp = enemyXp(rules.xpByCr, enemy)
    const count = validCount(enemy.count)
    if (xp === undefined || count === 0) continue
    totalXp += xp * count
    enemyCount += count
  }

  if (partySize === 0 || enemyCount === 0) {
    return { status: 'none', model: rules.model, totalXp, adjustedXp: totalXp, multiplier: 1, thresholds, band: null, belowLowest: false, aboveHighest: false, next: null }
  }

  let multiplier: number
  switch (rules.model) {
    case 'xp-thresholds-multiplier':
      multiplier = multiplierFor(rules, enemyCount, partySize)
      break
    case 'xp-budget-per-character':
      multiplier = 1
      break
    default:
      return assertNever(rules)
  }
  const adjustedXp = totalXp * multiplier
  return { status: 'evaluated', model: rules.model, totalXp, adjustedXp, multiplier, thresholds, ...classify(thresholds, adjustedXp) }
}
