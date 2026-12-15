import { z } from 'zod'
import {
  emptyLibrary, filterCharacters, libraryCreatureSchema, libraryPartySchema, librarySchema, mergeLibrary, replaceLibrary, savedCharacterSchema, LIBRARY_LIMITS,
  type Library, type LibraryCreature, type LibraryParty, type ListCounts, type SavedCharacter,
} from '~~/core/library'
import { downloadJson, readStorage, writeStorage } from '~/composables/useToolState'
import { encounterLibraryKey } from '~/utils/storageKeys'
import { systems } from '~/utils/systems'

// Version 2 added standalone characters; version 1 files have none and still load
const VERSION = 2

// Saved and exported format; the system id keeps libraries of different systems apart
const envelopeSchema = z.object({ version: z.union([z.literal(1), z.literal(VERSION)]), systemId: z.string().min(1), data: librarySchema })

export type CreatureInput = Omit<LibraryCreature, 'id'>
export type SavedCharacterInput = Omit<SavedCharacter, 'id'>
export type PartyInput = Omit<LibraryParty, 'id'>

export type LibraryChangeResult =
  | { ok: true, id: string }
  | { ok: false, reason: 'limit' | 'invalid' | 'notFound', error: string }

export type LibraryImportMode = 'merge' | 'replace'

export type LibraryImportResult =
  // With 'replace', `added` counts the whole imported library
  | { ok: true, added: ListCounts, skipped: ListCounts, message: string }
  | { ok: false, error: string }

function parseEnvelope(text: string): z.infer<typeof envelopeSchema> | undefined {
  try {
    const result = envelopeSchema.safeParse(JSON.parse(text))
    return result.success ? result.data : undefined
  } catch {
    return undefined
  }
}

export type EncounterLibrary = ReturnType<typeof useEncounterLibrary>

// Encounter library of one system: creatures, parties and characters persisted in localStorage, exportable and importable
export function useEncounterLibrary(systemId: string) {
  const { t, locale } = useNuxtApp().$i18n
  const key = encounterLibraryKey(systemId)
  const state = ref<Library>(emptyLibrary())
  let hydrated = false

  function serialize(): string {
    return JSON.stringify({ version: VERSION, systemId, data: state.value })
  }

  // Reads the saved library once; anything invalid or from another system is ignored
  function hydrate() {
    if (hydrated) return
    hydrated = true
    const stored = readStorage(key)
    const envelope = stored === null ? undefined : parseEnvelope(stored)
    if (envelope?.systemId === systemId) state.value = envelope.data
  }

  // Storage only exists on the client: hydrate on mount so as not to break hydration
  if (import.meta.client) {
    if (getCurrentInstance()) onMounted(hydrate)
    else hydrate()
  }

  function commit(next: Library) {
    state.value = next
    writeStorage(key, serialize())
  }

  function failure(reason: 'limit' | 'invalid' | 'notFound', error: string): LibraryChangeResult {
    return { ok: false, reason, error }
  }

  // Adds a creature, or replaces the one with `id`
  function saveCreature(input: CreatureInput, id?: string): LibraryChangeResult {
    // A change made before mounting must not overwrite what is saved
    hydrate()
    const { creatures } = state.value
    if (id === undefined && creatures.length >= LIBRARY_LIMITS.creatures) {
      return failure('limit', t('encounterLibrary.errors.creatureLimit', { max: LIBRARY_LIMITS.creatures }))
    }
    if (id !== undefined && !creatures.some((item) => item.id === id)) {
      return failure('notFound', t('encounterLibrary.errors.notFound'))
    }
    if (input.tags.length > LIBRARY_LIMITS.tags) {
      return failure('limit', t('encounterLibrary.errors.tagLimit', { max: LIBRARY_LIMITS.tags }))
    }
    const parsed = libraryCreatureSchema.safeParse({ ...input, id: id ?? crypto.randomUUID() })
    if (!parsed.success) return failure('invalid', t('encounterLibrary.errors.invalidCreature'))
    const creature = parsed.data
    commit({
      ...state.value,
      creatures: id === undefined ? [...creatures, creature] : creatures.map((item) => item.id === id ? creature : item),
    })
    return { ok: true, id: creature.id }
  }

  // Adds a party, or replaces the one with `id`
  function saveParty(input: PartyInput, id?: string): LibraryChangeResult {
    hydrate()
    const { parties } = state.value
    if (id === undefined && parties.length >= LIBRARY_LIMITS.parties) {
      return failure('limit', t('encounterLibrary.errors.partyLimit', { max: LIBRARY_LIMITS.parties }))
    }
    if (id !== undefined && !parties.some((item) => item.id === id)) {
      return failure('notFound', t('encounterLibrary.errors.notFound'))
    }
    if (input.characters.length > LIBRARY_LIMITS.partyCharacters) {
      return failure('limit', t('encounterLibrary.errors.characterLimit', { max: LIBRARY_LIMITS.partyCharacters }))
    }
    const parsed = libraryPartySchema.safeParse({ ...input, id: id ?? crypto.randomUUID() })
    if (!parsed.success) return failure('invalid', t('encounterLibrary.errors.invalidParty'))
    const party = parsed.data
    commit({
      ...state.value,
      parties: id === undefined ? [...parties, party] : parties.map((item) => item.id === id ? party : item),
    })
    return { ok: true, id: party.id }
  }

  // Adds a standalone character, or replaces the one with `id`
  function saveCharacter(input: SavedCharacterInput, id?: string): LibraryChangeResult {
    hydrate()
    const { characters } = state.value
    if (id === undefined && characters.length >= LIBRARY_LIMITS.characters) {
      return failure('limit', t('encounterLibrary.errors.savedCharacterLimit', { max: LIBRARY_LIMITS.characters }))
    }
    if (id !== undefined && !characters.some((item) => item.id === id)) {
      return failure('notFound', t('encounterLibrary.errors.notFound'))
    }
    const parsed = savedCharacterSchema.safeParse({ ...input, id: id ?? crypto.randomUUID() })
    if (!parsed.success) return failure('invalid', t('encounterLibrary.errors.invalidSavedCharacter'))
    const character = parsed.data
    commit({
      ...state.value,
      characters: id === undefined ? [...characters, character] : characters.map((item) => item.id === id ? character : item),
    })
    return { ok: true, id: character.id }
  }

  function removeCharacter(id: string): void {
    hydrate()
    commit({ ...state.value, characters: state.value.characters.filter((item) => item.id !== id) })
  }

  function searchCharacters(query: string): SavedCharacter[] {
    return filterCharacters(state.value.characters, query)
  }

  function removeCreature(id: string): void {
    hydrate()
    commit({ ...state.value, creatures: state.value.creatures.filter((item) => item.id !== id) })
  }

  function removeParty(id: string): void {
    hydrate()
    commit({ ...state.value, parties: state.value.parties.filter((item) => item.id !== id) })
  }

  function clear(): void {
    hydrated = true
    state.value = emptyLibrary()
    writeStorage(key, null)
  }

  function exportJson(): void {
    hydrate()
    downloadJson(`library-${systemId}.json`, serialize())
  }

  // Display name of a system in the current language; the raw id if there is no such profile
  function systemName(id: string): string {
    const names = systems.find((system) => system.id === id)?.names
    if (!names) return id
    return (locale.value === 'es' ? names.es : undefined) ?? names.en
  }

  function describeCounts(counts: ListCounts): string {
    return t('encounterLibrary.counts.list', {
      characters: t('encounterLibrary.counts.characters', counts.characters),
      creatures: t('encounterLibrary.counts.creatures', counts.creatures),
      parties: t('encounterLibrary.counts.parties', counts.parties),
    })
  }

  // Validates the whole file before touching the library; on failure returns the localized error and changes nothing
  async function importJson(file: Blob, mode: LibraryImportMode): Promise<LibraryImportResult> {
    let envelope: ReturnType<typeof parseEnvelope>
    try {
      envelope = parseEnvelope(await file.text())
    } catch {
      envelope = undefined
    }
    if (!envelope) return { ok: false, error: t('encounterLibrary.errors.importError') }
    if (envelope.systemId !== systemId) {
      return { ok: false, error: t('encounterLibrary.errors.otherSystem', { system: systemName(envelope.systemId) }) }
    }
    hydrate()
    if (mode === 'replace') {
      commit(replaceLibrary(envelope.data))
      const { creatures, parties, characters } = envelope.data
      const added = { creatures: creatures.length, parties: parties.length, characters: characters.length }
      const message = t('encounterLibrary.results.replaced', { total: describeCounts(added) })
      return { ok: true, added, skipped: { creatures: 0, parties: 0, characters: 0 }, message }
    }
    const { library, added, skipped } = mergeLibrary(state.value, envelope.data)
    commit(library)
    const message = t('encounterLibrary.results.merged', { added: describeCounts(added), skipped: describeCounts(skipped) })
    return { ok: true, added, skipped, message }
  }

  return {
    // Read only: changes go through the functions below, which validate and save them
    library: computed(() => state.value),
    addCreature: (input: CreatureInput) => saveCreature(input),
    updateCreature: (id: string, input: CreatureInput) => saveCreature(input, id),
    removeCreature,
    addParty: (input: PartyInput) => saveParty(input),
    updateParty: (id: string, input: PartyInput) => saveParty(input, id),
    removeParty,
    addCharacter: (input: SavedCharacterInput) => saveCharacter(input),
    updateCharacter: (id: string, input: SavedCharacterInput) => saveCharacter(input, id),
    removeCharacter,
    searchCharacters,
    clear,
    exportJson,
    importJson,
  }
}
