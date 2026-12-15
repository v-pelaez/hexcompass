import { describe, expect, it } from 'vitest'
import {
  emptyLibrary,
  filterCharacters,
  filterCreatures,
  LIBRARY_LIMITS,
  libraryCreatureSchema,
  libraryPartySchema,
  librarySchema,
  mergeLibrary,
  partyToRows,
  replaceLibrary,
  rowsToCharacters,
  savedCharacterSchema,
  type Library,
  type LibraryCreature,
  type LibraryParty,
  type SavedCharacter,
} from './index.ts'

const creature = (id: string, extra: Partial<LibraryCreature> = {}): LibraryCreature => ({ id, name: `Creature ${id}`, mode: 'cr', cr: '1', tags: [], ...extra })
const party = (id: string, levels: number[] = [1]): LibraryParty => ({ id, name: `Party ${id}`, characters: levels.map((level, i) => ({ id: `${id}-${i}`, level })) })
const hero = (id: string, extra: Partial<SavedCharacter> = {}): SavedCharacter => ({ id, name: `Hero ${id}`, level: 3, ...extra })
const many = <T>(length: number, make: (id: string) => T, prefix = 'i') => Array.from({ length }, (_, i) => make(`${prefix}${i}`))
const library = (extra: Partial<Library> = {}): Library => ({ ...emptyLibrary(), ...extra })
const ids = () => {
  let next = 0
  return () => `id-${++next}`
}
const text = (length: number) => 'a'.repeat(length)

describe('creature schema', () => {
  const valid = (extra: Record<string, unknown>) => libraryCreatureSchema.safeParse({ ...creature('a'), ...extra }).success

  it('accepts values at the limits', () => {
    expect(valid({ name: text(60), cr: text(8), tags: Array.from({ length: 10 }, () => text(30)) })).toBe(true)
    expect(valid({ mode: 'xp', cr: undefined, xp: 0 })).toBe(true)
    expect(valid({ mode: 'xp', xp: 10_000_000 })).toBe(true)
  })

  it('requires the value of its mode', () => {
    expect(valid({ mode: 'cr', cr: undefined, xp: 100 })).toBe(false)
    expect(valid({ mode: 'xp', cr: '1', xp: undefined })).toBe(false)
  })

  it.each([
    { id: '' },
    { name: '' },
    { name: '   ' },
    { name: text(61) },
    { mode: 'other' },
    { cr: '' },
    { cr: text(9) },
    { xp: -1 },
    { xp: 10_000_001 },
    { xp: Number.NaN },
    { tags: Array.from({ length: 11 }, () => 'x') },
    { tags: [''] },
    { tags: [text(31)] },
    { tags: undefined },
  ])('rejects %o', (extra) => {
    expect(valid(extra)).toBe(false)
  })
})

describe('party schema', () => {
  const valid = (extra: Record<string, unknown>) => libraryPartySchema.safeParse({ ...party('p'), ...extra }).success
  const character = (extra: Record<string, unknown>) => valid({ characters: [{ id: 'c', level: 1, ...extra }] })

  it('accepts values at the limits', () => {
    expect(valid({ name: text(60), characters: party('p', Array.from({ length: 12 }, () => 30)).characters })).toBe(true)
    expect(character({ name: text(60), className: text(40) })).toBe(true)
  })

  it('rejects a bad name or character count', () => {
    expect(valid({ name: '' })).toBe(false)
    expect(valid({ name: text(61) })).toBe(false)
    expect(valid({ characters: [] })).toBe(false)
    expect(valid({ characters: party('p', Array.from({ length: 13 }, () => 1)).characters })).toBe(false)
  })

  it.each([{ id: '' }, { name: text(61) }, { className: text(41) }, { level: 0 }, { level: 31 }, { level: 1.5 }])('rejects a character with %o', (extra) => {
    expect(character(extra)).toBe(false)
  })

  it('rejects duplicate character ids', () => {
    expect(valid({ characters: [{ id: 'c', level: 1 }, { id: 'c', level: 2 }] })).toBe(false)
  })
})

describe('library schema', () => {
  const valid = (value: Library) => librarySchema.safeParse(value).success

  it('accepts an empty library and full lists', () => {
    expect(valid(emptyLibrary())).toBe(true)
    expect(valid({ creatures: many(LIBRARY_LIMITS.creatures, creature), parties: many(LIBRARY_LIMITS.parties, party), characters: many(LIBRARY_LIMITS.characters, hero) })).toBe(true)
  })

  it('rejects over-limit lists', () => {
    expect(valid(library({ creatures: many(201, creature) }))).toBe(false)
    expect(valid(library({ parties: many(21, party) }))).toBe(false)
    expect(valid(library({ characters: many(LIBRARY_LIMITS.characters + 1, hero) }))).toBe(false)
  })

  it('rejects duplicate ids within a list, but not across lists', () => {
    expect(valid(library({ creatures: [creature('a'), creature('a')] }))).toBe(false)
    expect(valid(library({ parties: [party('a'), party('a')] }))).toBe(false)
    expect(valid(library({ characters: [hero('a'), hero('a')] }))).toBe(false)
    expect(valid(library({ creatures: [creature('a')], parties: [party('a')], characters: [hero('a')] }))).toBe(true)
  })

  it('reads a library from before characters as having none', () => {
    const result = librarySchema.safeParse({ creatures: [creature('a')], parties: [] })
    expect(result.success && result.data.characters).toEqual([])
  })
})

describe('saved character schema', () => {
  const valid = (extra: Record<string, unknown>) => savedCharacterSchema.safeParse({ ...hero('a'), ...extra }).success

  it('checks name, level and note', () => {
    expect(valid({})).toBe(true)
    expect(valid({ note: text(LIBRARY_LIMITS.noteLength) })).toBe(true)
    expect(valid({ note: text(LIBRARY_LIMITS.noteLength + 1) })).toBe(false)
    expect(valid({ name: '   ' })).toBe(false)
    expect(valid({ name: text(LIBRARY_LIMITS.nameLength + 1) })).toBe(false)
    expect(valid({ level: 0 })).toBe(false)
    expect(valid({ level: 31 })).toBe(false)
    expect(valid({ level: 2.5 })).toBe(false)
  })
})

describe('filterCharacters', () => {
  const list = [hero('a', { name: 'Árbol', note: 'Druid' }), hero('b', { name: 'Borin' })]

  it('matches name or note ignoring case and accents; blank matches all', () => {
    expect(filterCharacters(list, 'arbol').map((c) => c.id)).toEqual(['a'])
    expect(filterCharacters(list, 'DRUID').map((c) => c.id)).toEqual(['a'])
    expect(filterCharacters(list, ' ')).toEqual(list)
    expect(filterCharacters(list, 'zzz')).toEqual([])
  })
})

describe('mergeLibrary', () => {
  it('keeps the local item on an id clash and adds the new ones', () => {
    const current = library({ creatures: [creature('a', { name: 'Local' })], parties: [party('p', [3])], characters: [hero('h', { name: 'Local' })] })
    const incoming = library({ creatures: [creature('a', { name: 'Remote' }), creature('b')], parties: [party('p', [9]), party('q')], characters: [hero('h'), hero('i')] })
    const result = mergeLibrary(current, incoming)
    expect(result.library.creatures.map((c) => c.name)).toEqual(['Local', 'Creature b'])
    expect(result.library.parties).toEqual([party('p', [3]), party('q')])
    expect(result.library.characters.map((c) => c.name)).toEqual(['Local', 'Hero i'])
    expect(result.added).toEqual({ creatures: 1, parties: 1, characters: 1 })
    expect(result.skipped).toEqual({ creatures: 1, parties: 1, characters: 1 })
  })

  it('adds only up to the limits and counts the rest as skipped', () => {
    const current = library({ creatures: many(198, creature), parties: many(20, party), characters: many(LIBRARY_LIMITS.characters, hero) })
    const incoming = library({ creatures: [creature('i0'), ...many(5, creature, 'n')], parties: many(2, party, 'n'), characters: many(2, hero, 'n') })
    const result = mergeLibrary(current, incoming)
    expect(result.library.creatures).toHaveLength(200)
    expect(result.library.creatures.slice(198).map((c) => c.id)).toEqual(['n0', 'n1'])
    expect(result.library.parties).toHaveLength(20)
    expect(result.added).toEqual({ creatures: 2, parties: 0, characters: 0 })
    expect(result.skipped).toEqual({ creatures: 4, parties: 2, characters: 2 })
  })

  it('adds a repeated incoming id only once', () => {
    const result = mergeLibrary(emptyLibrary(), library({ creatures: [creature('a'), creature('a')] }))
    expect(result.library.creatures).toHaveLength(1)
    expect(result.added.creatures).toBe(1)
    expect(result.skipped.creatures).toBe(1)
  })

  it('does not modify its arguments', () => {
    const current = emptyLibrary()
    const incoming = library({ creatures: [creature('a')], parties: [party('p')] })
    mergeLibrary(current, incoming)
    expect(current).toEqual(emptyLibrary())
    expect(incoming.creatures).toHaveLength(1)
  })
})

describe('emptyLibrary and replaceLibrary', () => {
  it('returns a new empty library each time', () => {
    expect(emptyLibrary()).toEqual({ creatures: [], parties: [], characters: [] })
    expect(emptyLibrary().creatures).not.toBe(emptyLibrary().creatures)
  })

  it('returns the incoming content in new lists', () => {
    const incoming = library({ creatures: [creature('a')], parties: [party('p')], characters: [hero('h')] })
    const result = replaceLibrary(incoming)
    expect(result).toEqual(incoming)
    expect(result.creatures).not.toBe(incoming.creatures)
    expect(result.parties).not.toBe(incoming.parties)
    expect(result.characters).not.toBe(incoming.characters)
  })
})

describe('party rows', () => {
  it('groups characters by level, sorted', () => {
    expect(partyToRows(party('p', [10, 2, 10, 2, 2]))).toEqual([{ level: 2, count: 3 }, { level: 10, count: 2 }])
  })

  it('creates one unnamed character per count with the injected ids', () => {
    expect(rowsToCharacters([{ level: 5, count: 2 }, { level: 3, count: 1 }], ids())).toEqual([
      { id: 'id-1', level: 5 },
      { id: 'id-2', level: 5 },
      { id: 'id-3', level: 3 },
    ])
  })

  it('caps the result at 12 characters', () => {
    const characters = rowsToCharacters([{ level: 1, count: 8 }, { level: 2, count: 1_000_000 }], ids())
    expect(characters).toHaveLength(12)
    expect(characters.at(-1)).toEqual({ id: 'id-12', level: 2 })
  })

  it('clamps levels and ignores unusable rows', () => {
    const rows = [{ level: 0, count: 1 }, { level: 99, count: 1.9 }, { level: Number.NaN, count: 2 }, { level: 4, count: -1 }, { level: 4, count: Number.POSITIVE_INFINITY }]
    expect(rowsToCharacters(rows, ids()).map((c) => c.level)).toEqual([1, 30])
  })

  it('round-trips rows', () => {
    const rows = [{ level: 1, count: 2 }, { level: 7, count: 3 }]
    expect(partyToRows({ id: 'p', name: 'P', characters: rowsToCharacters(rows, ids()) })).toEqual(rows)
  })
})

describe('filterCreatures', () => {
  const list = [creature('a', { name: 'Dragón Rojo', tags: ['fire'] }), creature('b', { name: 'Goblin', tags: ['Montaña', 'cave'] })]
  const found = (query: string) => filterCreatures(list, query).map((c) => c.id)

  it('matches the name ignoring case and accents', () => {
    expect(found('DRAGON')).toEqual(['a'])
    expect(found('gób')).toEqual(['b'])
  })

  it('matches any tag ignoring case and accents', () => {
    expect(found('montana')).toEqual(['b'])
    expect(found('FÍRE')).toEqual(['a'])
  })

  it('returns everything for a blank query and nothing without a match', () => {
    expect(found('  ')).toEqual(['a', 'b'])
    expect(found('lich')).toEqual([])
  })
})
