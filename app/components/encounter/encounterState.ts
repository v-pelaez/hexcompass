import { z } from 'zod'
import type { PartyGroup } from '~~/core/encounter'
import {
  LIBRARY_LIMITS, libraryCharacterSchema, partyToRows, rowsToCharacters, type LibraryCharacter, type LibraryCreature,
} from '~~/core/library'

const count = z.number().int().min(0).max(99)
const MAX_PARTY_ROWS = 20

// Older saves have rows that only point to a creature by id: with no name to show, they become plain rows
function dropUnnamedCreature<T extends { creatureId?: string, name?: string }>(row: T): T {
  if (row.creatureId === undefined || row.name !== undefined) return row
  const plain = { ...row }
  delete plain.creatureId
  return plain
}

// A character of the party as typed in the calculator: as a library one, but it needs no id
const characterSchema = libraryCharacterSchema.omit({ id: true })

export const encounterStateSchema = z.object({
  // Saves from before individual characters have no mode nor list: they load as groups
  partyMode: z.enum(['groups', 'individuals']).default('groups'),
  // The party in groups mode
  party: z.array(z.object({ level: z.number().int().min(1).max(30), count })).max(MAX_PARTY_ROWS),
  // The party in individuals mode. Kept in groups mode too, so that names and classes come back
  characters: z.array(characterSchema).max(LIBRARY_LIMITS.partyCharacters).default(() => []),
  enemies: z.array(z.object({
    creatureId: z.string().max(100).optional(),
    // Link to a creature of the user library; name, mode, cr and xp are then its snapshot.
    // No maximum length, because library ids have none
    libraryId: z.string().min(1).optional(),
    name: z.string().max(60).optional(),
    mode: z.enum(['cr', 'xp']),
    cr: z.string().max(8),
    xp: z.number().min(0).max(10_000_000),
    count,
  }).transform(dropUnnamedCreature)).max(40),
})

export type EncounterState = z.infer<typeof encounterStateSchema>
export type EnemyRow = EncounterState['enemies'][number]
export type PartyMode = EncounterState['partyMode']
export type PartyCharacter = EncounterState['characters'][number]

export function defaultEncounterState(): EncounterState {
  return { partyMode: 'groups', party: [{ level: 1, count: 4 }], characters: [], enemies: [] }
}

export function newEnemy(): EnemyRow {
  return { mode: 'cr', cr: '1', xp: 100, count: 1 }
}

const MAX_ROWS = 40
const MAX_COUNT = 99
const MAX_NAME = 60

export interface CustomCreature { name: string, mode: 'cr' | 'xp', cr?: string, xp?: number }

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

/** Creatures of the user library, indexed by id. */
export type CreaturesById = ReadonlyMap<string, LibraryCreature>

type Snapshot = Pick<EnemyRow, 'name' | 'mode' | 'cr' | 'xp'>

// A library creature may keep both CR and XP, but only the one for its mode may reach a row.
// Rows always have both fields, so the other one is left empty
function valuesFor(mode: EnemyRow['mode'], cr = '', xp = 0): Omit<Snapshot, 'name'> {
  return mode === 'cr' ? { mode, cr, xp: 0 } : { mode, cr: '', xp }
}

function snapshotOf(creature: LibraryCreature): Snapshot {
  return { name: creature.name, ...valuesFor(creature.mode, creature.cr, creature.xp) }
}

/** Adds one library creature: bumps the row linked to it, or appends a new linked row. */
export function addFromLibrary(state: EncounterState, creature: LibraryCreature): EncounterState {
  const index = state.enemies.findIndex(row => row.libraryId === creature.id)
  if (index >= 0) return increment(state, index)
  if (state.enemies.length >= MAX_ROWS) return state
  return { ...state, enemies: [...state.enemies, { libraryId: creature.id, ...snapshotOf(creature), count: 1 }] }
}

/**
 * Rows to display and calculate with: linked rows take the current library values, and keep their snapshot
 * if the creature is gone. Same length and order as `state.enemies`, so indexes match.
 */
export function resolveRows(state: EncounterState, creaturesById: CreaturesById): EnemyRow[] {
  return state.enemies.map((row) => {
    const creature = row.libraryId === undefined ? undefined : creaturesById.get(row.libraryId)
    if (!creature) return row
    const snapshot = snapshotOf(creature)
    const keys = Object.keys(snapshot) as (keyof Snapshot)[]
    return keys.every(key => row[key] === snapshot[key]) ? row : { ...row, ...snapshot }
  })
}

/** Saves the current library values in the linked rows. Returns the same state if nothing changed. */
export function refreshSnapshots(state: EncounterState, creaturesById: CreaturesById): EncounterState {
  const enemies = resolveRows(state, creaturesById)
  return enemies.every((row, index) => row === state.enemies[index]) ? state : { ...state, enemies }
}

/** Links a row to a library creature, e.g. after saving a custom row to the library. Out-of-range index is a no-op. */
export function linkRow(state: EncounterState, index: number, libraryId: string): EncounterState {
  const row = state.enemies[index]
  if (!row) return state
  const linked: EnemyRow = { ...row, ...valuesFor(row.mode, row.cr, row.xp), libraryId }
  delete linked.creatureId
  return replaceRow(state, index, linked)
}

/**
 * Replaces the party rows, e.g. with those of a saved party. Levels above `maxLevel` (the last one of the
 * system's tables) are lowered to it, and the rows that then share a level are merged.
 */
export function applyParty(state: EncounterState, rows: readonly PartyGroup[], maxLevel: number = LIBRARY_LIMITS.maxLevel): EncounterState {
  const counts = new Map<number, number>()
  for (const row of rows) {
    const level = Math.min(row.level, maxLevel)
    counts.set(level, Math.min(MAX_COUNT, (counts.get(level) ?? 0) + row.count))
  }
  return { ...state, party: [...counts].slice(0, MAX_PARTY_ROWS).map(([level, count]) => ({ level, count })) }
}

/** Replaces the party with the characters of a saved one, with their names and classes. */
export function applySavedParty(state: EncounterState, saved: readonly LibraryCharacter[], maxLevel: number = LIBRARY_LIMITS.maxLevel): EncounterState {
  const characters = saved.map(({ name, className, level }) => ({
    ...(name === undefined ? {} : { name }),
    ...(className === undefined ? {} : { className }),
    level: Math.min(level, maxLevel),
  }))
  return { ...applyParty(state, partyToRows({ characters }), maxLevel), characters }
}

/** The party as level and count groups, which is what the difficulty is calculated with. */
export function partyGroups(state: EncounterState): PartyGroup[] {
  return state.partyMode === 'individuals' ? partyToRows(state) : state.party
}

export function partySize(state: EncounterState): number {
  return partyGroups(state).reduce((sum, group) => sum + group.count, 0)
}

const isNamed = ({ name, className }: PartyCharacter) => Boolean(name?.trim() || className?.trim())

/**
 * The characters that make up the groups, up to the party limit, giving them the remembered names and classes.
 * A named character takes a place of its level or else the nearest one, so unnamed ones are the first to go.
 */
export function charactersFor(rows: readonly PartyGroup[], remembered: readonly PartyCharacter[]): PartyCharacter[] {
  // The same groups with other levels mean the party levelled up: characters move with their group
  const before = partyToRows({ characters: remembered })
  const levelledUp = before.length === rows.length
    && rows.every((row, i) => row.count === before[i]!.count && (i === 0 || row.level > rows[i - 1]!.level))
  const candidates = levelledUp
    ? remembered.map(item => ({ ...item, level: rows[before.findIndex(row => row.level === item.level)]!.level }))
    : remembered

  const free = rowsToCharacters([...rows], () => '').map(item => item.level)
  const placed = new Map<number, number>()
  function place(index: number, level: number) {
    const at = free.indexOf(level)
    if (at < 0) return
    free.splice(at, 1)
    placed.set(index, level)
  }
  candidates.forEach((item, i) => { if (isNamed(item)) place(i, item.level) })
  candidates.forEach((item, i) => {
    if (!isNamed(item) || placed.has(i) || !free.length) return
    place(i, free.reduce((best, level) => Math.abs(level - item.level) < Math.abs(best - item.level) ? level : best))
  })
  candidates.forEach((item, i) => { if (!isNamed(item)) place(i, item.level) })

  const kept = candidates.flatMap((item, i) => placed.has(i) ? [{ ...item, level: placed.get(i)! }] : [])
  return [...kept, ...free.map(level => ({ level }))]
}

/**
 * Changes how the party is entered, converting it. Groups too big to list one by one stay as they are
 * (the same state is returned), so that nobody is lost.
 */
export function setPartyMode(state: EncounterState, partyMode: PartyMode): EncounterState {
  if (partyMode === state.partyMode) return state
  if (partyMode === 'groups') return { ...state, partyMode, party: partyToRows(state) }
  if (partySize(state) > LIBRARY_LIMITS.partyCharacters) return state
  return { ...state, partyMode, characters: charactersFor(state.party, state.characters) }
}

/**
 * Adds one library character to the party as a row of its own. A party entered as groups switches to
 * individual characters first; its groups stay in the state until the mode is changed back.
 * Returns the same state if there is no room (or the groups are too many to list one by one).
 */
export function addCharacterFromLibrary(state: EncounterState, character: { name?: string, className?: string, level: number }, maxLevel: number = LIBRARY_LIMITS.maxLevel): EncounterState {
  const base = setPartyMode(state, 'individuals')
  if (base.partyMode !== 'individuals' || base.characters.length >= LIBRARY_LIMITS.partyCharacters) return state
  const { name, className, level } = character
  const row: PartyCharacter = {
    ...(name === undefined ? {} : { name }),
    ...(className === undefined ? {} : { className }),
    level: Math.min(level, maxLevel),
  }
  return { ...base, characters: [...base.characters, row] }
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
