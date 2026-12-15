import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LIBRARY_LIMITS, emptyLibrary, type Library } from '~~/core/library'
import { systems } from '~/utils/systems'
import { useEncounterLibrary, type CreatureInput, type PartyInput, type SavedCharacterInput } from './useEncounterLibrary'

const SYSTEM = 'system-a'
const KEY = 'library:encounter:system-a'

const goblin: CreatureInput = { name: 'Goblin', mode: 'cr', cr: '1/4', tags: ['forest'] }
const heroes: PartyInput = { name: 'Heroes', characters: [{ id: 'c1', level: 3 }] }

function file(content: string): Blob {
  return new Blob([content], { type: 'application/json' })
}

function libraryFile(data: Partial<Library>, systemId = SYSTEM, version = 2): Blob {
  return file(JSON.stringify({ version, systemId, data }))
}

function creature(id: string) {
  return { ...goblin, id }
}

// Captures what exportJson would download
async function download(run: () => void) {
  const blobs: Blob[] = []
  const names: string[] = []
  Object.assign(URL, { createObjectURL: (blob: Blob) => { blobs.push(blob); return 'blob:x' }, revokeObjectURL: () => {} })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { names.push(this.download) })
  run()
  return { name: names[0], text: await blobs[0]!.text() }
}

describe('useEncounterLibrary', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('survives a reload and is separate per system', () => {
    const first = useEncounterLibrary(SYSTEM)
    first.addCreature(goblin)
    first.addParty(heroes)
    expect(useEncounterLibrary('system-b').library.value).toEqual(emptyLibrary())
    useEncounterLibrary('system-b').addCreature({ ...goblin, name: 'Orc' })
    const reloaded = useEncounterLibrary(SYSTEM).library.value
    expect(reloaded).toEqual(first.library.value)
    expect(reloaded.creatures.map((item) => item.name)).toEqual(['Goblin'])
    expect(JSON.parse(window.localStorage.getItem(KEY) as string)).toMatchObject({ version: 2, systemId: SYSTEM })
  })

  it('hydrates on mount inside a component', async () => {
    useEncounterLibrary(SYSTEM).addCreature(goblin)
    let during = -1
    let store!: ReturnType<typeof useEncounterLibrary>
    await mountSuspended(defineComponent({
      setup() {
        store = useEncounterLibrary(SYSTEM)
        during = store.library.value.creatures.length
        return () => null
      },
    }))
    expect(during).toBe(0)
    expect(store.library.value.creatures).toHaveLength(1)
  })

  it('ignores saved data that is invalid or from another system', () => {
    for (const bad of ['not json', JSON.stringify({ version: 1, systemId: 'system-b', data: { creatures: [creature('a')], parties: [] } })]) {
      window.localStorage.setItem(KEY, bad)
      expect(useEncounterLibrary(SYSTEM).library.value).toEqual(emptyLibrary())
    }
  })

  it('adds, updates, removes and clears', () => {
    const store = useEncounterLibrary(SYSTEM)
    const added = store.addCreature({ ...goblin, name: '  Goblin  ' })
    const party = store.addParty(heroes)
    if (!added.ok || !party.ok) throw new Error('not added')
    expect(store.library.value.creatures[0]).toEqual({ ...goblin, id: added.id })
    expect(store.updateCreature(added.id, { name: 'Boss', mode: 'xp', xp: 100, tags: [] })).toEqual({ ok: true, id: added.id })
    expect(store.updateParty(party.id, { ...heroes, name: 'Villains' })).toEqual({ ok: true, id: party.id })
    expect(store.library.value.creatures).toEqual([{ id: added.id, name: 'Boss', mode: 'xp', xp: 100, tags: [] }])
    expect(store.library.value.parties[0]!.name).toBe('Villains')
    store.removeCreature(added.id)
    store.removeParty(party.id)
    expect(useEncounterLibrary(SYSTEM).library.value).toEqual(emptyLibrary())
    store.addCreature(goblin)
    store.clear()
    expect(store.library.value).toEqual(emptyLibrary())
    expect(window.localStorage.getItem(KEY)).toBeNull()
  })

  it('rejects invalid input and unknown ids without changes', () => {
    const store = useEncounterLibrary(SYSTEM)
    expect(store.addCreature({ ...goblin, name: '   ' })).toMatchObject({ ok: false, reason: 'invalid' })
    expect(store.addParty({ ...heroes, characters: [] })).toMatchObject({ ok: false, reason: 'invalid' })
    expect(store.updateCreature('missing', goblin)).toMatchObject({ ok: false, reason: 'notFound' })
    expect(store.updateParty('missing', heroes)).toMatchObject({ ok: false, reason: 'notFound' })
    expect(store.library.value).toEqual(emptyLibrary())
  })

  it('reports when a limit is hit', async () => {
    const store = useEncounterLibrary(SYSTEM)
    const tags = Array.from({ length: LIBRARY_LIMITS.tags + 1 }, (_, i) => `tag${i}`)
    const characters = Array.from({ length: LIBRARY_LIMITS.partyCharacters + 1 }, (_, i) => ({ id: `c${i}`, level: 1 }))
    expect(store.addCreature({ ...goblin, tags })).toMatchObject({ ok: false, reason: 'limit' })
    expect(store.addParty({ ...heroes, characters })).toMatchObject({ ok: false, reason: 'limit' })
    const creatures = Array.from({ length: LIBRARY_LIMITS.creatures }, (_, i) => creature(`id${i}`))
    const parties = Array.from({ length: LIBRARY_LIMITS.parties }, (_, i) => ({ ...heroes, id: `p${i}` }))
    await store.importJson(libraryFile({ creatures, parties }), 'replace')
    expect(store.addCreature(goblin)).toEqual({ ok: false, reason: 'limit', error: expect.stringContaining(String(LIBRARY_LIMITS.creatures)) })
    expect(store.addParty(heroes)).toEqual({ ok: false, reason: 'limit', error: expect.stringContaining(String(LIBRARY_LIMITS.parties)) })
    // A full library can still be edited
    expect(store.updateCreature('id0', goblin)).toEqual({ ok: true, id: 'id0' })
  })

  it('an export imported into an empty library restores it', async () => {
    const source = useEncounterLibrary(SYSTEM)
    source.addCreature(goblin)
    source.addCharacter({ name: 'Aria', level: 4 })
    source.addParty(heroes)
    const exported = await download(source.exportJson)
    const saved = source.library.value
    expect(exported.name).toBe('library-system-a.json')
    source.clear()
    const target = useEncounterLibrary(SYSTEM)
    expect(await target.importJson(file(exported.text), 'merge')).toMatchObject({ ok: true, added: { creatures: 1, parties: 1, characters: 1 } })
    expect(target.library.value).toEqual(saved)
  })

  it('reports the characters added and skipped in the import message', async () => {
    const store = useEncounterLibrary(SYSTEM)
    const characters = [{ id: 'c1', name: 'Ana', level: 3 }, { id: 'c2', name: 'Bo', level: 1 }]
    const first = await store.importJson(libraryFile({ creatures: [], parties: [], characters }), 'merge')
    expect(first).toMatchObject({ ok: true, message: 'Import finished. Added: 2 characters, 0 creatures, 0 parties. Skipped: 0 characters, 0 creatures, 0 parties.' })
    const again = await store.importJson(libraryFile({ creatures: [], parties: [], characters: [characters[0]!] }), 'merge')
    expect(again).toMatchObject({ ok: true, message: 'Import finished. Added: 0 characters, 0 creatures, 0 parties. Skipped: 1 character, 0 creatures, 0 parties.' })
    const replaced = await store.importJson(libraryFile({ creatures: [], parties: [], characters }), 'replace')
    expect(replaced).toMatchObject({ ok: true, message: 'Library replaced. It now has: 2 characters, 0 creatures, 0 parties.' })
  })

  it('merge skips existing ids, adds new ones within limits and counts both', async () => {
    const store = useEncounterLibrary(SYSTEM)
    const local = Array.from({ length: LIBRARY_LIMITS.creatures - 1 }, (_, i) => creature(`id${i}`))
    await store.importJson(libraryFile({ creatures: local, parties: [] }), 'replace')
    const incoming = { creatures: [{ ...creature('id0'), name: 'Other' }, creature('new1'), creature('new2')], parties: [{ ...heroes, id: 'p1' }] }
    const result = await store.importJson(libraryFile(incoming), 'merge')
    expect(result).toEqual({
      ok: true,
      added: { creatures: 1, parties: 1, characters: 0 },
      skipped: { creatures: 2, parties: 0, characters: 0 },
      message: 'Import finished. Added: 0 characters, 1 creature, 1 party. Skipped: 0 characters, 2 creatures, 0 parties.',
    })
    expect(store.library.value.creatures).toHaveLength(LIBRARY_LIMITS.creatures)
    expect(store.library.value.creatures[0]!.name).toBe('Goblin')
    expect(useEncounterLibrary(SYSTEM).library.value).toEqual(store.library.value)
  })

  it('replace swaps the library', async () => {
    const store = useEncounterLibrary(SYSTEM)
    store.addCreature(goblin)
    store.addParty(heroes)
    const incoming = { creatures: [creature('new')], parties: [], characters: [] }
    expect(await store.importJson(libraryFile(incoming), 'replace')).toMatchObject({ ok: true, added: { creatures: 1, parties: 0, characters: 0 } })
    expect(store.library.value).toEqual(incoming)
    expect(useEncounterLibrary(SYSTEM).library.value).toEqual(incoming)
  })

  it('a bad file or another system leaves the library unchanged', async () => {
    const store = useEncounterLibrary(SYSTEM)
    store.addCreature(goblin)
    const before = window.localStorage.getItem(KEY)
    const data = { creatures: [creature('new')], parties: [], characters: [] }
    const bad = [
      'not json',
      'null',
      JSON.stringify({ version: 3, systemId: SYSTEM, data }),
      JSON.stringify({ version: 1, data }),
      JSON.stringify({ version: 1, systemId: SYSTEM, data: { creatures: [creature('new'), { id: 'x' }], parties: [] } }),
    ]
    const other = systems[0]!
    for (const mode of ['merge', 'replace'] as const) {
      for (const content of bad) {
        expect(await store.importJson(file(content), mode)).toEqual({ ok: false, error: expect.stringContaining('unchanged') })
      }
      expect(await store.importJson(libraryFile(data, other.id), mode)).toEqual({ ok: false, error: expect.stringContaining(`(${other.names.en})`) })
      expect(await store.importJson(libraryFile(data, 'homebrew'), mode)).toEqual({ ok: false, error: expect.stringContaining('(homebrew)') })
    }
    expect(window.localStorage.getItem(KEY)).toBe(before)
    expect(store.library.value.creatures).toHaveLength(1)
  })

  describe('characters', () => {
    const aria: SavedCharacterInput = { name: 'Aria', level: 4, note: 'Elf ranger' }

    it('creates, updates, deletes and searches', () => {
      const store = useEncounterLibrary(SYSTEM)
      const created = store.addCharacter(aria)
      expect(created.ok).toBe(true)
      const id = (created as { id: string }).id
      store.addCharacter({ name: 'Borin', level: 2 })
      expect(store.searchCharacters('RANGER').map((item) => item.name)).toEqual(['Aria'])
      expect(store.searchCharacters('bor').map((item) => item.name)).toEqual(['Borin'])
      expect(store.searchCharacters('  ')).toHaveLength(2)
      expect(store.updateCharacter(id, { name: 'Aria II', level: 5 })).toEqual({ ok: true, id })
      expect(store.library.value.characters[0]).toEqual({ id, name: 'Aria II', level: 5 })
      expect(store.updateCharacter('missing', aria)).toMatchObject({ ok: false, reason: 'notFound' })
      expect(useEncounterLibrary(SYSTEM).library.value.characters).toHaveLength(2)
      store.removeCharacter(id)
      expect(store.library.value.characters.map((item) => item.name)).toEqual(['Borin'])
    })

    it('rejects invalid input and enforces the limit', () => {
      const store = useEncounterLibrary(SYSTEM)
      for (const bad of [{ name: '  ', level: 3 }, { name: 'A', level: 0 }, { name: 'A', level: 31 }, { name: 'A', level: 1.5 }, { name: 'A', level: 1, note: 'x'.repeat(LIBRARY_LIMITS.noteLength + 1) }]) {
        expect(store.addCharacter(bad)).toMatchObject({ ok: false, reason: 'invalid' })
      }
      for (let i = 0; i < LIBRARY_LIMITS.characters; i++) store.addCharacter({ name: `C${i}`, level: 1 })
      expect(store.addCharacter(aria)).toMatchObject({ ok: false, reason: 'limit' })
      expect(store.library.value.characters).toHaveLength(LIBRARY_LIMITS.characters)
    })

    it('exports characters and imports a file or stored library from before them', async () => {
      const store = useEncounterLibrary(SYSTEM)
      store.addCharacter(aria)
      const exported = await download(store.exportJson)
      expect(JSON.parse(exported.text).data.characters).toHaveLength(1)
      const legacy = { creatures: [creature('a')], parties: [] }
      window.localStorage.setItem(KEY, JSON.stringify({ version: 1, systemId: SYSTEM, data: legacy }))
      expect(useEncounterLibrary(SYSTEM).library.value).toEqual({ ...legacy, characters: [] })
      const target = useEncounterLibrary(SYSTEM)
      target.addCharacter(aria)
      expect(await target.importJson(libraryFile(legacy, SYSTEM, 1), 'merge')).toMatchObject({ ok: true, added: { creatures: 0, characters: 0 } })
      expect(await target.importJson(libraryFile(legacy, SYSTEM, 1), 'replace')).toMatchObject({ ok: true, added: { creatures: 1, characters: 0 } })
      expect(target.library.value.characters).toEqual([])
    })
  })

  it('works when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied') })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('denied') })
    const store = useEncounterLibrary(SYSTEM)
    expect(store.addCreature(goblin).ok).toBe(true)
    expect(store.library.value.creatures).toHaveLength(1)
    store.clear()
    expect(store.library.value).toEqual(emptyLibrary())
  })
})
