import { z } from 'zod'

const count = z.number().int().min(0).max(99)

// Older saves have rows that only point to a creature by id: with no name to show, they become plain rows
function dropUnnamedCreature<T extends { creatureId?: string, name?: string }>(row: T): T {
  if (row.creatureId === undefined || row.name !== undefined) return row
  const plain = { ...row }
  delete plain.creatureId
  return plain
}

export const encounterStateSchema = z.object({
  party: z.array(z.object({ level: z.number().int().min(1).max(30), count })).max(20),
  enemies: z.array(z.object({
    creatureId: z.string().max(100).optional(),
    name: z.string().max(60).optional(),
    mode: z.enum(['cr', 'xp']),
    cr: z.string().max(8),
    xp: z.number().min(0).max(10_000_000),
    count,
  }).transform(dropUnnamedCreature)).max(40),
})

export type EncounterState = z.infer<typeof encounterStateSchema>
export type EnemyRow = EncounterState['enemies'][number]

export function defaultEncounterState(): EncounterState {
  return { party: [{ level: 1, count: 4 }], enemies: [] }
}

export function newEnemy(): EnemyRow {
  return { mode: 'cr', cr: '1', xp: 100, count: 1 }
}

const MAX_ROWS = 40
const MAX_COUNT = 99
const MAX_NAME = 60

/** Minimum a listed creature must expose to become a row. */
export interface CreatureRef { id: string, label: string, cr: string }

export interface CustomCreature { name: string, mode: 'cr' | 'xp', cr?: string, xp?: number }

/** Adds one creature: bumps the row with the same creatureId, or appends a new row. */
export function addCreature(state: EncounterState, creature: CreatureRef): EncounterState {
  const index = state.enemies.findIndex(row => row.creatureId === creature.id)
  if (index >= 0) return increment(state, index)
  if (state.enemies.length >= MAX_ROWS) return state
  return {
    ...state,
    enemies: [...state.enemies, { creatureId: creature.id, name: creature.label.slice(0, MAX_NAME), mode: 'cr', cr: creature.cr, xp: 0, count: 1 }],
  }
}

/** Appends a named custom row (never merged, since it has no creatureId). */
export function addCustom(state: EncounterState, custom: CustomCreature): EncounterState {
  if (state.enemies.length >= MAX_ROWS) return state
  const row: EnemyRow = {
    name: custom.name.trim().slice(0, MAX_NAME),
    mode: custom.mode,
    cr: custom.cr ?? '1',
    xp: custom.xp ?? 0,
    count: 1,
  }
  return { ...state, enemies: [...state.enemies, row] }
}

/** +1 on a row, capped at the schema max. Out-of-range index is a no-op. */
export function increment(state: EncounterState, index: number): EncounterState {
  const row = state.enemies[index]
  if (!row || row.count >= MAX_COUNT) return state
  return replaceRow(state, index, { ...row, count: row.count + 1 })
}

/** -1 on a row; a row at count 1 (or less) is removed. */
export function decrement(state: EncounterState, index: number): EncounterState {
  const row = state.enemies[index]
  if (!row) return state
  if (row.count <= 1) return { ...state, enemies: state.enemies.filter((_, i) => i !== index) }
  return replaceRow(state, index, { ...row, count: row.count - 1 })
}

function replaceRow(state: EncounterState, index: number, row: EnemyRow): EncounterState {
  return { ...state, enemies: state.enemies.map((r, i) => i === index ? row : r) }
}
