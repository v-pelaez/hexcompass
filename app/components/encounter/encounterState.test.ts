import { describe, expect, it } from 'vitest'
import { evaluateEncounter, type EncounterRules } from '~~/core/encounter'
import { LIBRARY_LIMITS, partyToRows, type LibraryCreature } from '~~/core/library'
import profile2014 from '~~/data/systems/5e-2014.json'
import {
  addCharacterFromLibrary, addCustom, addFromLibrary, applyParty, applySavedParty, charactersFor, decrement, defaultEncounterState,
  encounterStateSchema, increment, linkRow, partyGroups, refreshSnapshots, resolveRows, setPartyMode,
  type EncounterState, type EnemyRow,
} from './encounterState'

const rules = profile2014.encounter as EncounterRules
const goblin: LibraryCreature = { id: 'goblin', name: 'Goblin', mode: 'cr', cr: '1/4', tags: [] }
// A row picked from the former creature list, as it may still be saved
const picked: EnemyRow = { creatureId: 'goblin', name: 'Goblin', mode: 'cr', cr: '1/4', xp: 0, count: 1 }

describe('encounterState', () => {
  it('parses a legacy state and evaluates the same difficulty', () => {
    const legacy = { party: [{ level: 3, count: 4 }], enemies: [{ mode: 'cr', cr: '2', xp: 100, count: 3 }, { mode: 'xp', cr: '1', xp: 250, count: 2 }] }
    const parsed = encounterStateSchema.parse(legacy)
    expect(parsed).toEqual({ ...legacy, partyMode: 'groups', characters: [] })
    const groups = (s: EncounterState) => s.enemies.map(r => r.mode === 'xp' ? { xp: r.xp, count: r.count } : { cr: r.cr, count: r.count })
    expect(evaluateEncounter(rules, parsed.party, groups(parsed)))
      .toEqual(evaluateEncounter(rules, legacy.party, groups(legacy as EncounterState)))
  })

  it('turns saved rows that only have a creature id into plain CR rows', () => {
    const saved = { party: [{ level: 3, count: 4 }], enemies: [{ creatureId: 'goblin', mode: 'cr', cr: '1/4', xp: 0, count: 6 }, { name: 'Ogre', mode: 'cr', cr: '2', xp: 0, count: 1 }] }
    const parsed = encounterStateSchema.parse(saved)
    expect(parsed.enemies).toStrictEqual([{ mode: 'cr', cr: '1/4', xp: 0, count: 6 }, { name: 'Ogre', mode: 'cr', cr: '2', xp: 0, count: 1 }])
  })

  it('keeps saved picked rows through export/import', () => {
    const state = { ...defaultEncounterState(), enemies: [picked] }
    expect(encounterStateSchema.parse(JSON.parse(JSON.stringify(state)))).toEqual(state)
  })

  it('does not mutate the input state', () => {
    const base = defaultEncounterState()
    addCustom(base, { name: 'Homebrew', mode: 'cr' })
    expect(base.enemies).toEqual([])
  })

  it('decrement at count 1 removes the row, otherwise lowers it', () => {
    let state = addFromLibrary(addFromLibrary(defaultEncounterState(), goblin), goblin)
    state = decrement(state, 0)
    expect(state.enemies[0]!.count).toBe(1)
    expect(decrement(state, 0).enemies).toEqual([])
  })

  it('increment respects the schema max', () => {
    let state = addFromLibrary(defaultEncounterState(), goblin)
    state = { ...state, enemies: [{ ...state.enemies[0]!, count: 99 }] }
    expect(increment(state, 0).enemies[0]!.count).toBe(99)
    expect(encounterStateSchema.safeParse(increment(state, 0)).success).toBe(true)
  })

  it('ignores out-of-range indexes', () => {
    const state = addFromLibrary(defaultEncounterState(), goblin)
    expect(increment(state, 5)).toBe(state)
    expect(decrement(state, -1)).toBe(state)
  })

  it('custom rows keep their name through export/import', () => {
    const state = addCustom(defaultEncounterState(), { name: 'Homebrew Ogre', mode: 'xp', xp: 450 })
    const imported = encounterStateSchema.parse(JSON.parse(JSON.stringify(state)))
    expect(imported.enemies[0]).toMatchObject({ name: 'Homebrew Ogre', mode: 'xp', xp: 450, count: 1 })
    expect(imported.enemies[0]!.creatureId).toBeUndefined()
  })

  it('custom names are trimmed and capped at 60 characters', () => {
    const state = addCustom(defaultEncounterState(), { name: `  ${'x'.repeat(80)}`, mode: 'cr', cr: '2' })
    expect(state.enemies[0]!.name).toHaveLength(60)
    expect(encounterStateSchema.safeParse(state).success).toBe(true)
  })

  it('lowers the levels of a party to the highest one of the system, merging rows', () => {
    const rows = [{ level: 5, count: 2 }, { level: 21, count: 1 }, { level: 30, count: 3 }]
    expect(applyParty(defaultEncounterState(), rows, 20).party).toStrictEqual([{ level: 5, count: 2 }, { level: 20, count: 4 }])
    expect(applyParty(defaultEncounterState(), rows).party).toStrictEqual(rows)
  })
})

// Both keep the value their mode does not use, as library creatures may
const ogre: LibraryCreature = { id: 'lib-ogre', name: 'Ogre', mode: 'cr', cr: '2', xp: 9999, tags: [] }
const cultist: LibraryCreature = { id: 'lib-cultist', name: 'Cultist', mode: 'xp', cr: '5', xp: 250, tags: [] }
const library = (...creatures: LibraryCreature[]) => new Map(creatures.map(creature => [creature.id, creature]))

// Both values are passed on purpose: a row must not carry a value its mode does not use
function totalXp(rows: EnemyRow[]) {
  const groups = rows.map(row => row.mode === 'xp' ? { xp: row.xp, count: row.count } : { cr: row.cr, count: row.count })
  return evaluateEncounter(rules, [{ level: 3, count: 4 }], groups).totalXp
}

describe('encounterState with the user library', () => {
  it('adding a library creature creates a linked row with only the value for its mode', () => {
    const base = defaultEncounterState()
    const state = addFromLibrary(addFromLibrary(base, ogre), cultist)
    expect(state.enemies).toStrictEqual([
      { libraryId: 'lib-ogre', name: 'Ogre', mode: 'cr', cr: '2', xp: 0, count: 1 },
      { libraryId: 'lib-cultist', name: 'Cultist', mode: 'xp', cr: '', xp: 250, count: 1 },
    ])
    expect(base.enemies).toEqual([])
    expect(encounterStateSchema.parse(JSON.parse(JSON.stringify(state)))).toStrictEqual(state)
  })

  it('adding it again increments the linked row', () => {
    const state = addFromLibrary(addFromLibrary(defaultEncounterState(), ogre), ogre)
    expect(state.enemies).toHaveLength(1)
    expect(state.enemies[0]!.count).toBe(2)
  })

  it('does not add rows over the limit, but still increments linked ones', () => {
    let state = addFromLibrary(defaultEncounterState(), ogre)
    while (state.enemies.length < 40) state = addCustom(state, { name: 'Filler', mode: 'cr' })
    expect(addFromLibrary(state, cultist)).toBe(state)
    expect(addFromLibrary(state, ogre).enemies[0]!.count).toBe(2)
    expect(encounterStateSchema.safeParse(state).success).toBe(true)
  })

  it('keeps long library ids loadable', () => {
    const state = addFromLibrary(defaultEncounterState(), { ...ogre, id: 'x'.repeat(200) })
    expect(encounterStateSchema.safeParse(state).success).toBe(true)
  })

  it('resolves linked rows with the current library values', () => {
    const state = addFromLibrary(defaultEncounterState(), ogre)
    const edited = library({ ...ogre, name: 'Elder Ogre', cr: '3' })
    expect(resolveRows(state, edited)).toStrictEqual([{ libraryId: 'lib-ogre', name: 'Elder Ogre', mode: 'cr', cr: '3', xp: 0, count: 1 }])
    expect(totalXp(resolveRows(state, edited))).toBe(700)
    const byXp = resolveRows(state, library({ ...ogre, mode: 'xp', xp: 1234 }))
    expect(byXp[0]).toMatchObject({ mode: 'xp', cr: '', xp: 1234 })
    expect(totalXp(byXp)).toBe(1234)
    expect(state.enemies[0]).toMatchObject({ name: 'Ogre', cr: '2' })
  })

  it('leaves unlinked rows and rows whose creature is missing as they are', () => {
    const state = addFromLibrary(addCustom(defaultEncounterState(), { name: 'Homebrew', mode: 'xp', xp: 50 }), ogre)
    const rows = resolveRows(state, library())
    expect(rows).toStrictEqual(state.enemies)
    expect(totalXp(rows)).toBe(500)
  })

  it('keeps the last values after the creature is edited and then deleted', () => {
    const state = addFromLibrary(addFromLibrary(defaultEncounterState(), cultist), cultist)
    const refreshed = refreshSnapshots(state, library({ ...cultist, name: 'Zealot', xp: 300 }))
    expect(resolveRows(refreshed, library())).toStrictEqual([{ libraryId: 'lib-cultist', name: 'Zealot', mode: 'xp', cr: '', xp: 300, count: 2 }])
    expect(refreshSnapshots(refreshed, library())).toBe(refreshed)
    expect(state.enemies[0]).toMatchObject({ name: 'Cultist', xp: 250 })
  })

  it('refreshing with nothing to change returns the same state', () => {
    const state = addFromLibrary(addCustom(defaultEncounterState(), { name: 'Homebrew', mode: 'cr' }), ogre)
    expect(refreshSnapshots(state, library(ogre, cultist))).toBe(state)
  })

  it('links a custom row to a library id', () => {
    const base = addCustom(defaultEncounterState(), { name: 'Homebrew', mode: 'xp', xp: 450 })
    const state = linkRow(base, 0, 'lib-new')
    expect(state.enemies).toStrictEqual([{ libraryId: 'lib-new', name: 'Homebrew', mode: 'xp', cr: '', xp: 450, count: 1 }])
    expect(base.enemies[0]!.libraryId).toBeUndefined()
    const saved: LibraryCreature = { id: 'lib-new', name: 'Homebrew', mode: 'xp', xp: 450, tags: [] }
    expect(addFromLibrary(state, saved).enemies).toHaveLength(1)
    expect(linkRow(base, 3, 'lib-new')).toBe(base)
  })

  it('linking a row replaces its legacy creature id', () => {
    const state = linkRow({ ...defaultEncounterState(), enemies: [picked] }, 0, 'lib-goblin')
    expect(state.enemies).toStrictEqual([{ libraryId: 'lib-goblin', name: 'Goblin', mode: 'cr', cr: '1/4', xp: 0, count: 1 }])
  })

  it('applies a saved party as rows grouped by level', () => {
    const base = addFromLibrary(defaultEncounterState(), ogre)
    const rows = partyToRows({ id: 'p', name: 'Heroes', characters: [{ id: 'a', level: 5 }, { id: 'b', level: 3 }, { id: 'c', level: 5 }] })
    const state = applyParty(base, rows)
    expect(state.party).toStrictEqual([{ level: 3, count: 1 }, { level: 5, count: 2 }])
    expect(state.party[0]).not.toBe(rows[0])
    expect(state.enemies).toBe(base.enemies)
    expect(base.party).toEqual([{ level: 1, count: 4 }])
    expect(encounterStateSchema.safeParse(state).success).toBe(true)
  })
})

describe('encounterState party by character', () => {
  const characters = [{ name: 'Mira', className: 'Rogue', level: 4 }, { level: 5 }, { level: 4 }]
  const individuals: EncounterState = { ...defaultEncounterState(), partyMode: 'individuals', characters }
  const foes = [{ cr: '2', count: 3 }]

  it('loads an old save unchanged in groups mode', () => {
    const parsed = encounterStateSchema.parse({ party: [{ level: 3, count: 4 }, { level: 3, count: 0 }], enemies: [] })
    expect(parsed).toStrictEqual({ partyMode: 'groups', party: [{ level: 3, count: 4 }, { level: 3, count: 0 }], characters: [], enemies: [] })
  })

  it('keeps names and classes through export and import, up to the party limit', () => {
    expect(encounterStateSchema.parse(JSON.parse(JSON.stringify(individuals)))).toStrictEqual(individuals)
    const crowd = Array.from({ length: 13 }, () => ({ level: 1 }))
    expect(encounterStateSchema.safeParse({ ...individuals, characters: crowd }).success).toBe(false)
  })

  it('calculates the same difficulty as the equivalent groups', () => {
    const groups = [{ level: 4, count: 2 }, { level: 5, count: 1 }]
    expect(partyGroups(individuals)).toEqual(groups)
    expect(evaluateEncounter(rules, partyGroups(individuals), foes)).toEqual(evaluateEncounter(rules, groups, foes))
  })

  it('switches to groups and back without losing names', () => {
    const groups = setPartyMode(individuals, 'groups')
    expect(groups.party).toEqual([{ level: 4, count: 2 }, { level: 5, count: 1 }])
    expect(setPartyMode(groups, 'individuals').characters).toStrictEqual(characters)
  })

  it('turns groups into unnamed characters, and refuses when they do not fit', () => {
    expect(setPartyMode(defaultEncounterState(), 'individuals').characters).toStrictEqual(Array.from({ length: 4 }, () => ({ level: 1 })))
    const big: EncounterState = { ...defaultEncounterState(), party: [{ level: 1, count: 13 }] }
    expect(setPartyMode(big, 'individuals')).toBe(big)
  })

  it('removes unnamed characters first when a count is lowered', () => {
    const remembered = [{ level: 4 }, { name: 'Mira', level: 4 }, { className: 'Bard', level: 4 }]
    expect(charactersFor([{ level: 4, count: 2 }], remembered)).toStrictEqual(remembered.slice(1))
  })

  it('moves characters with their group when the whole party levels up', () => {
    const remembered = [{ name: 'Ilse', level: 5 }, { name: 'Mira', level: 4 }]
    expect(charactersFor([{ level: 5, count: 1 }, { level: 6, count: 1 }], remembered))
      .toStrictEqual([{ name: 'Ilse', level: 6 }, { name: 'Mira', level: 5 }])
  })

  it('keeps a name whose level is gone at the nearest one', () => {
    expect(charactersFor([{ level: 2, count: 1 }, { level: 7, count: 2 }], [{ name: 'Mira', level: 6 }]))
      .toStrictEqual([{ name: 'Mira', level: 7 }, { level: 2 }, { level: 7 }])
  })

  it('applies a saved party with names, lowering levels the system does not reach', () => {
    const state = applySavedParty(individuals, [{ id: 'a', name: 'Brannoc', className: 'Fighter', level: 25 }, { id: 'b', level: 3 }], 20)
    expect(state.characters).toStrictEqual([{ name: 'Brannoc', className: 'Fighter', level: 20 }, { level: 3 }])
    expect(state.party).toStrictEqual([{ level: 3, count: 1 }, { level: 20, count: 1 }])
    expect(state.partyMode).toBe('individuals')
  })
})

describe('addCharacterFromLibrary', () => {
  const ana = { name: 'Ana', level: 3 }

  it('appends a character row in characters mode', () => {
    const state = addCharacterFromLibrary({ ...defaultEncounterState(), partyMode: 'individuals', characters: [{ level: 2 }] }, ana)
    expect(state.characters).toStrictEqual([{ level: 2 }, { name: 'Ana', level: 3 }])
  })

  it('switches from blocks to characters first, leaving the blocks in the state', () => {
    const state = addCharacterFromLibrary({ ...defaultEncounterState(), party: [{ level: 1, count: 2 }] }, ana)
    expect(state.partyMode).toBe('individuals')
    expect(state.characters).toStrictEqual([{ level: 1 }, { level: 1 }, { name: 'Ana', level: 3 }])
    expect(state.party).toStrictEqual([{ level: 1, count: 2 }])
    expect(partyGroups(state)).toStrictEqual([{ level: 1, count: 2 }, { level: 3, count: 1 }])
  })

  it('lowers the level to the highest one of the system', () => {
    expect(addCharacterFromLibrary(defaultEncounterState(), { level: 25 }, 20).characters.at(-1)).toStrictEqual({ level: 20 })
  })

  it('does nothing when the party is full or the blocks are too big to list', () => {
    const full = { ...defaultEncounterState(), partyMode: 'individuals' as const, characters: Array.from({ length: LIBRARY_LIMITS.partyCharacters }, () => ({ level: 1 })) }
    expect(addCharacterFromLibrary(full, ana)).toBe(full)
    const big = { ...defaultEncounterState(), party: [{ level: 1, count: LIBRARY_LIMITS.partyCharacters + 1 }] }
    expect(addCharacterFromLibrary(big, ana)).toBe(big)
  })
})
