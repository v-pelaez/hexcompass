import type { PartyGroup } from '../encounter/index.ts'
import { LIBRARY_LIMITS, type Library, type LibraryCharacter, type LibraryCreature, type LibraryParty, type SavedCharacter } from './schema.ts'

export * from './schema.ts'

export interface ListCounts { creatures: number, parties: number, characters: number }

export interface MergeResult {
  library: Library
  added: ListCounts
  // Duplicate ids and items over the limit
  skipped: ListCounts
}

export function emptyLibrary(): Library {
  return { creatures: [], parties: [], characters: [] }
}

export function replaceLibrary(incoming: Library): Library {
  return { creatures: [...incoming.creatures], parties: [...incoming.parties], characters: [...incoming.characters] }
}

function mergeList<T extends { id: string }>(current: T[], incoming: T[], max: number) {
  const items = [...current]
  const ids = new Set(current.map((item) => item.id))
  for (const item of incoming) {
    if (ids.has(item.id) || items.length >= max) continue
    ids.add(item.id)
    items.push(item)
  }
  const added = items.length - current.length
  return { items, added, skipped: incoming.length - added }
}

// Adds the incoming items with a new id; on an id clash the local item wins
export function mergeLibrary(current: Library, incoming: Library): MergeResult {
  const creatures = mergeList(current.creatures, incoming.creatures, LIBRARY_LIMITS.creatures)
  const parties = mergeList(current.parties, incoming.parties, LIBRARY_LIMITS.parties)
  const characters = mergeList(current.characters, incoming.characters, LIBRARY_LIMITS.characters)
  return {
    library: { creatures: creatures.items, parties: parties.items, characters: characters.items },
    added: { creatures: creatures.added, parties: parties.added, characters: characters.added },
    skipped: { creatures: creatures.skipped, parties: parties.skipped, characters: characters.skipped },
  }
}

// Characters grouped by level, lowest level first
export function partyToRows(party: LibraryParty | { characters: readonly { level: number }[] }): PartyGroup[] {
  const counts = new Map<number, number>()
  for (const { level } of party.characters) counts.set(level, (counts.get(level) ?? 0) + 1)
  return [...counts].sort(([a], [b]) => a - b).map(([level, count]) => ({ level, count }))
}

// One unnamed character per count, in row order, up to the party limit.
// Levels are clamped to the allowed range; rows without a usable level or count add nobody.
export function rowsToCharacters(rows: PartyGroup[], newId: () => string): LibraryCharacter[] {
  const characters: LibraryCharacter[] = []
  for (const row of rows) {
    if (!Number.isFinite(row.level)) continue
    const level = Math.min(LIBRARY_LIMITS.maxLevel, Math.max(LIBRARY_LIMITS.minLevel, Math.floor(row.level)))
    const count = Number.isFinite(row.count) ? Math.floor(row.count) : 0
    for (let i = 0; i < count && characters.length < LIBRARY_LIMITS.partyCharacters; i++) {
      characters.push({ id: newId(), level })
    }
  }
  return characters
}

// Lowercase without accents, for comparisons
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

// Creatures whose name or any tag contains the query; a blank query matches all
export function filterCreatures(creatures: LibraryCreature[], query: string): LibraryCreature[] {
  const needle = fold(query.trim())
  if (needle === '') return [...creatures]
  return creatures.filter((creature) => [creature.name, ...creature.tags].some((text) => fold(text).includes(needle)))
}

// Saved characters whose name or note contains the query; a blank query matches all
export function filterCharacters(characters: SavedCharacter[], query: string): SavedCharacter[] {
  const needle = fold(query.trim())
  if (needle === '') return [...characters]
  return characters.filter((character) => [character.name, character.note ?? ''].some((text) => fold(text).includes(needle)))
}
