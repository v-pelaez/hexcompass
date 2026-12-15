<script setup lang="ts">
import { xpOfCr } from '~~/core/encounter'
import { filterCharacters, filterCreatures, LIBRARY_LIMITS, type LibraryCreature, type LibraryParty, type SavedCharacter } from '~~/core/library'
import type { CreatureInput, EncounterLibrary, LibraryImportMode, PartyInput, SavedCharacterInput } from '~/composables/useEncounterLibrary'
import CharacterForm from './CharacterForm.vue'
import CreatureForm from './CreatureForm.vue'
import PartyForm from './PartyForm.vue'
import { buttonClass, fieldClass, iconButtonClass } from './styles'
import type { EntryKind, EntryRef } from './entryRef'

const props = defineProps<{
  // Created once by the parent and shared: two instances would overwrite each other's changes
  store: EncounterLibrary
  // CRs of the system's profile, already in numeric order, and the XP of each one
  crOptions: readonly string[]
  xpByCr: Readonly<Record<string, number>>
}>()

// What the panel hands to the encounter: an entry to add, or the one being dragged (null when the drag ends)
const emit = defineEmits<{ add: [entry: EntryRef], drag: [entry: EntryRef | null] }>()

const { t, n } = useI18n()
const dragging = ref<EntryRef | null>(null)
function onDragStart(event: DragEvent, entry: EntryRef) {
  dragging.value = entry
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'copy'
    // Some browsers do not start a drag without data
    event.dataTransfer.setData('text/plain', `${entry.kind}:${entry.id}`)
  }
  emit('drag', entry)
}
function onDragEnd() {
  dragging.value = null
  emit('drag', null)
}
const isDragging = (kind: EntryKind, id: string) => dragging.value?.kind === kind && dragging.value.id === id
const rowClass = (kind: EntryKind, id: string) => ['flex items-center gap-2 rounded-lg', isDragging(kind, id) ? 'rotate-1 border border-accent bg-panel shadow-lg' : '']
const gripClass = 'hidden shrink-0 cursor-grab text-muted [@media(pointer:fine)]:block'
const addClass = 'flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-line bg-bg px-3 text-sm font-medium hover:bg-panel'
const characters = computed(() => props.store.library.value.characters)
const creatures = computed(() => props.store.library.value.creatures)
const parties = computed(() => props.store.library.value.parties)
const isEmpty = computed(() => !characters.value.length && !creatures.value.length && !parties.value.length)

const tabs = [
  { id: 'characters', icon: 'user', label: 'encounterLibrary.panel.tabCharacters' },
  { id: 'parties', icon: 'users', label: 'encounterLibrary.panel.tabParties' },
  { id: 'creatures', icon: 'skull', label: 'encounterLibrary.panel.tabCreatures' },
] as const
type Section = (typeof tabs)[number]['id']
const section = ref<Section>('characters')
const tabButtons = ref<HTMLButtonElement[]>([])
// Arrow keys move between tabs, as in any tab list
function onTabKey(event: KeyboardEvent, index: number) {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
  if (step === undefined) return
  event.preventDefault()
  const next = (index + step + tabs.length) % tabs.length
  section.value = tabs[next]!.id
  tabButtons.value[next]?.focus()
}

const charactersFull = computed(() => characters.value.length >= LIBRARY_LIMITS.characters)
const creaturesFull = computed(() => creatures.value.length >= LIBRARY_LIMITS.creatures)
const partiesFull = computed(() => parties.value.length >= LIBRARY_LIMITS.parties)

// Open form of a list: `{}` creates a new entry, `{ id }` edits one
interface Editing { id?: string }
function useEntryForm(addButton: () => HTMLElement | undefined) {
  const editing = ref<Editing | null>(null)
  const error = ref<string | null>(null)
  // Button that opened the form, to give it the focus back
  let opener: HTMLElement | null = null
  function toggle(event: Event, id?: string) {
    const same = editing.value !== null && editing.value.id === id
    opener = event.currentTarget as HTMLElement
    error.value = null
    editing.value = same ? null : { id }
  }
  function close() {
    editing.value = null
    // The add button leaves the page when another tab is shown: the one on screen now takes the focus
    nextTick(() => (opener?.isConnected ? opener : addButton())?.focus())
  }
  return { editing, error, toggle, close }
}
const { editing: characterEditing, error: characterError, toggle: toggleCharacterForm, close: closeCharacterForm } = useEntryForm(() => addCharacterButton.value)
const { editing: creatureEditing, error: creatureError, toggle: toggleCreatureForm, close: closeCreatureForm } = useEntryForm(() => addCreatureButton.value)
const { editing: partyEditing, error: partyError, toggle: togglePartyForm, close: closePartyForm } = useEntryForm(() => addPartyButton.value)

// One search box per tab; the search of a tab is kept while another one is shown
const characterQuery = ref('')
const partyQuery = ref('')
const creatureQuery = ref('')
const visibleCharacters = computed(() => {
  const matches = new Set(filterCharacters(characters.value, characterQuery.value).map(item => item.id))
  // The character being edited stays listed so that filtering does not discard its form
  return characters.value.filter(item => matches.has(item.id) || item.id === characterEditing.value?.id)
})
const visibleCreatures = computed(() => {
  const matches = new Set(filterCreatures(creatures.value, creatureQuery.value).map(item => item.id))
  return creatures.value.filter(item => matches.has(item.id) || item.id === creatureEditing.value?.id)
})
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
// A party matches by its name or the name of any of its characters
const visibleParties = computed(() => {
  const needle = fold(partyQuery.value.trim())
  if (!needle) return parties.value
  return parties.value.filter(party => party.id === partyEditing.value?.id
    || [party.name, ...party.characters.map(item => item.name ?? '')].some(text => fold(text).includes(needle)))
})

function saveCharacter(input: SavedCharacterInput) {
  const id = characterEditing.value?.id
  const saved = id === undefined ? props.store.addCharacter(input) : props.store.updateCharacter(id, input)
  if (!saved.ok) {
    characterError.value = saved.error
    return
  }
  // A new character must not be hidden by the current search
  if (id === undefined) characterQuery.value = ''
  closeCharacterForm()
}
function saveCreature(input: CreatureInput) {
  const id = creatureEditing.value?.id
  const saved = id === undefined ? props.store.addCreature(input) : props.store.updateCreature(id, input)
  if (!saved.ok) {
    creatureError.value = saved.error
    return
  }
  // A new creature must not be hidden by the current filter
  if (id === undefined) creatureQuery.value = ''
  closeCreatureForm()
}
function saveParty(input: PartyInput) {
  const id = partyEditing.value?.id
  const saved = id === undefined ? props.store.addParty(input) : props.store.updateParty(id, input)
  if (!saved.ok) {
    partyError.value = saved.error
    return
  }
  if (id === undefined) partyQuery.value = ''
  closePartyForm()
}

const addCharacterButton = ref<HTMLButtonElement>()
const addCreatureButton = ref<HTMLButtonElement>()
const addPartyButton = ref<HTMLButtonElement>()
// The pressed delete button disappears with its entry: the focus moves to the add button
function removeCharacter(id: string) {
  if (characterEditing.value?.id === id) characterEditing.value = null
  props.store.removeCharacter(id)
  nextTick(() => addCharacterButton.value?.focus())
}
function removeCreature(id: string) {
  if (creatureEditing.value?.id === id) creatureEditing.value = null
  props.store.removeCreature(id)
  nextTick(() => addCreatureButton.value?.focus())
}
function removeParty(id: string) {
  if (partyEditing.value?.id === id) partyEditing.value = null
  props.store.removeParty(id)
  nextTick(() => addPartyButton.value?.focus())
}

function creatureMeta(creature: LibraryCreature): string {
  if (creature.mode === 'xp') return t('encounterLibrary.panel.metaXp', { xp: n(creature.xp ?? 0) })
  const cr = creature.cr ?? ''
  const xp = xpOfCr(props.xpByCr, cr)
  return xp === undefined ? t('encounterLibrary.panel.metaCr', { cr }) : t('encounterLibrary.panel.metaCrXp', { cr, xp: n(xp) })
}
const characterMeta = (character: SavedCharacter) => [t('encounterLibrary.panel.metaLevel', { level: character.level }), character.note].filter(Boolean).join(' · ')
function partyMeta(party: LibraryParty): string {
  const levels = party.characters.map(item => item.level)
  const low = Math.min(...levels)
  const high = Math.max(...levels)
  return [t('encounterLibrary.panel.metaParty', levels.length), t('encounterLibrary.panel.metaLevel', { level: low === high ? low : `${low}-${high}` })].join(' · ')
}

// Export, import and delete all
const importMode = ref<LibraryImportMode>('merge')
const fileInput = ref<HTMLInputElement>()
const importButton = ref<HTMLButtonElement>()
const deleteButton = ref<HTMLButtonElement>()
const cancelButton = ref<HTMLButtonElement>()
const confirming = ref<'replace' | 'clear' | null>(null)
const pendingFile = shallowRef<File | null>(null)
const outcome = ref<{ ok: boolean, text: string } | null>(null)

function ask(what: 'replace' | 'clear') {
  outcome.value = null
  confirming.value = what
  nextTick(() => cancelButton.value?.focus())
}
function endConfirmation() {
  const opener = confirming.value === 'clear' ? deleteButton : importButton
  confirming.value = null
  pendingFile.value = null
  // After deleting everything the delete button is disabled
  nextTick(() => (opener.value?.disabled ? importButton : opener).value?.focus())
}
function closeForms() {
  characterEditing.value = null
  creatureEditing.value = null
  partyEditing.value = null
}

async function runImport(file: File, mode: LibraryImportMode) {
  const imported = await props.store.importJson(file, mode)
  outcome.value = imported.ok ? { ok: true, text: imported.message } : { ok: false, text: imported.error }
  // The entries being edited may be gone
  if (imported.ok && mode === 'replace') closeForms()
}

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // Allows picking the same file again
  input.value = ''
  if (!file) return
  outcome.value = null
  confirming.value = null
  if (importMode.value === 'merge') {
    runImport(file, 'merge')
    return
  }
  pendingFile.value = file
  ask('replace')
}

async function confirm() {
  const what = confirming.value
  const file = pendingFile.value
  if (what === 'clear') {
    props.store.clear()
    closeForms()
    outcome.value = { ok: true, text: t('encounterLibrary.results.cleared') }
  }
  endConfirmation()
  if (what === 'replace' && file) await runImport(file, 'replace')
}

const entryClass = 'rounded-xl border border-line bg-raised py-1 pr-1 pl-3'
// The list scrolls on its own, so the footer with the create button stays in view
const listClass = 'max-h-[260px] space-y-2 overflow-y-auto'
const backupButtonClass = 'flex size-11 flex-none items-center justify-center rounded-lg border border-line bg-raised hover:bg-panel'
const radioClass = 'size-4 shrink-0 accent-accent'
</script>

<template>
  <div aria-labelledby="lib-title" class="min-w-0" data-testid="library-panel" role="group">
    <div class="flex items-center gap-2">
      <AppIcon name="book-open" :size="22" class="shrink-0 text-accent-ink" />
      <h2 id="lib-title" class="text-xl font-semibold">{{ t('encounterLibrary.panel.title') }}</h2>
    </div>

    <div class="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-line bg-soft p-1" role="tablist" :aria-label="t('encounterLibrary.panel.sections')">
      <button
        v-for="(tab, index) in tabs"
        :id="`lib-tab-${tab.id}`"
        :key="tab.id"
        :ref="(el) => { if (el) tabButtons[index] = el as HTMLButtonElement }"
        type="button"
        role="tab"
        :aria-selected="section === tab.id"
        :aria-controls="`lib-panel-${tab.id}`"
        :tabindex="section === tab.id ? 0 : -1"
        class="flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-medium"
        :class="section === tab.id ? 'bg-accent text-on-accent' : 'text-muted hover:bg-panel'"
        :data-testid="`tab-${tab.id}`"
        @click="section = tab.id"
        @keydown="onTabKey($event, index)"
      ><AppIcon :name="tab.icon" :size="16" class="shrink-0" /><span class="truncate">{{ t(tab.label) }}</span></button>
    </div>

    <!-- The three lists stay mounted so that switching tabs keeps a half-filled form -->
    <div v-show="section === 'characters'" id="lib-panel-characters" role="tabpanel" aria-labelledby="lib-tab-characters" class="mt-3 space-y-3" data-testid="library-characters">
      <CharacterForm v-if="characterEditing && characterEditing.id === undefined" key="new" :error="characterError" @save="saveCharacter" @cancel="closeCharacterForm" />
      <template v-if="characters.length">
        <div>
          <label for="lib-search-characters" class="sr-only">{{ t('encounterLibrary.panel.searchCharacters') }}</label>
          <input id="lib-search-characters" v-model="characterQuery" type="search" autocomplete="off" :placeholder="t('encounterLibrary.panel.searchCharacters')" :class="fieldClass">
        </div>
        <p v-if="!visibleCharacters.length" role="status" class="text-sm text-muted" data-testid="no-matches">{{ t('encounterLibrary.panel.noMatches') }}</p>
      </template>
      <p v-else class="text-sm text-muted" data-testid="no-characters">{{ t('encounterLibrary.panel.noCharacters') }}</p>
      <ul v-if="visibleCharacters.length" :class="listClass">
        <li v-for="character in visibleCharacters" :key="character.id" :class="entryClass" data-testid="character-entry">
          <div :class="rowClass('character', character.id)" :draggable="true" data-testid="character-row" @dragstart="onDragStart($event, { kind: 'character', id: character.id })" @dragend="onDragEnd">
            <AppIcon name="grip-vertical" :size="18" :class="gripClass" :title="t('encounterLibrary.panel.dragHandle')" data-testid="drag-handle" />
            <AppIcon name="user" :size="18" class="shrink-0 text-accent-ink" />
            <div class="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <div class="font-semibold" data-testid="entry-name">{{ character.name }}</div>
              <div class="text-sm text-muted" data-testid="entry-meta">{{ characterMeta(character) }}</div>
            </div>
            <button type="button" :class="addClass" :aria-label="t('encounterLibrary.panel.addToParty', { name: character.name })" data-testid="add-character-entry" @click="emit('add', { kind: 'character', id: character.id })"><AppIcon name="plus" :size="16" class="shrink-0" />{{ t('encounterLibrary.panel.add') }}</button>
            <button type="button" :class="iconButtonClass" :aria-expanded="characterEditing?.id === character.id" :aria-label="t('encounterLibrary.panel.editNamed', { name: character.name })" data-testid="edit-character" @click="toggleCharacterForm($event, character.id)"><AppIcon name="pencil" :size="18" /></button>
            <button type="button" :class="iconButtonClass" :aria-label="t('encounterLibrary.panel.deleteNamed', { name: character.name })" data-testid="delete-character" @click="removeCharacter(character.id)"><AppIcon name="trash-2" :size="18" /></button>
          </div>
          <CharacterForm v-if="characterEditing?.id === character.id" class="mt-2 mr-1 mb-2" :character="character" :error="characterError" @save="saveCharacter" @cancel="closeCharacterForm" />
        </li>
      </ul>
      <p v-if="charactersFull" role="status" class="text-sm text-muted" data-testid="character-limit">{{ t('encounterLibrary.errors.savedCharacterLimit', { max: LIBRARY_LIMITS.characters }) }}</p>
    </div>

    <div v-show="section === 'parties'" id="lib-panel-parties" role="tabpanel" aria-labelledby="lib-tab-parties" class="mt-3 space-y-3" data-testid="library-parties">
      <PartyForm v-if="partyEditing && partyEditing.id === undefined" key="new" :error="partyError" @save="saveParty" @cancel="closePartyForm" />
      <template v-if="parties.length">
        <div>
          <label for="lib-search-parties" class="sr-only">{{ t('encounterLibrary.panel.searchParties') }}</label>
          <input id="lib-search-parties" v-model="partyQuery" type="search" autocomplete="off" :placeholder="t('encounterLibrary.panel.searchParties')" :class="fieldClass">
        </div>
        <p v-if="!visibleParties.length" role="status" class="text-sm text-muted" data-testid="no-matches">{{ t('encounterLibrary.panel.noMatches') }}</p>
      </template>
      <p v-else class="text-sm text-muted" data-testid="no-parties">{{ t('encounterLibrary.panel.noParties') }}</p>
      <ul v-if="visibleParties.length" :class="listClass">
        <li v-for="party in visibleParties" :key="party.id" :class="entryClass" data-testid="party-entry">
          <div :class="rowClass('party', party.id)" :draggable="true" data-testid="party-row" @dragstart="onDragStart($event, { kind: 'party', id: party.id })" @dragend="onDragEnd">
            <AppIcon name="grip-vertical" :size="18" :class="gripClass" :title="t('encounterLibrary.panel.dragHandle')" data-testid="drag-handle" />
            <AppIcon name="users" :size="18" class="shrink-0 text-accent-ink" />
            <div class="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <div class="font-semibold" data-testid="entry-name">{{ party.name }}</div>
              <div class="text-sm text-muted" data-testid="entry-meta">{{ partyMeta(party) }}</div>
            </div>
            <button type="button" :class="addClass" :aria-label="t('encounterLibrary.panel.addToParty', { name: party.name })" data-testid="add-party-entry" @click="emit('add', { kind: 'party', id: party.id })"><AppIcon name="plus" :size="16" class="shrink-0" />{{ t('encounterLibrary.panel.add') }}</button>
            <button type="button" :class="iconButtonClass" :aria-expanded="partyEditing?.id === party.id" :aria-label="t('encounterLibrary.panel.editNamed', { name: party.name })" data-testid="edit-party" @click="togglePartyForm($event, party.id)"><AppIcon name="pencil" :size="18" /></button>
            <button type="button" :class="iconButtonClass" :aria-label="t('encounterLibrary.panel.deleteNamed', { name: party.name })" data-testid="delete-party" @click="removeParty(party.id)"><AppIcon name="trash-2" :size="18" /></button>
          </div>
          <PartyForm v-if="partyEditing?.id === party.id" class="mt-2 mr-1 mb-2" :party="party" :error="partyError" @save="saveParty" @cancel="closePartyForm" />
        </li>
      </ul>
      <p v-if="partiesFull" role="status" class="text-sm text-muted" data-testid="party-limit">{{ t('encounterLibrary.errors.partyLimit', { max: LIBRARY_LIMITS.parties }) }}</p>
    </div>

    <div v-show="section === 'creatures'" id="lib-panel-creatures" role="tabpanel" aria-labelledby="lib-tab-creatures" class="mt-3 space-y-3" data-testid="library-creatures">
      <CreatureForm v-if="creatureEditing && creatureEditing.id === undefined" key="new" :cr-options="crOptions" :error="creatureError" @save="saveCreature" @cancel="closeCreatureForm" />
      <template v-if="creatures.length">
        <div>
          <label for="lib-search-creatures" class="sr-only">{{ t('encounterLibrary.panel.searchCreatures') }}</label>
          <input id="lib-search-creatures" v-model="creatureQuery" type="search" autocomplete="off" :placeholder="t('encounterLibrary.panel.searchCreatures')" :class="fieldClass">
        </div>
        <p v-if="!visibleCreatures.length" role="status" class="text-sm text-muted" data-testid="no-matches">{{ t('encounterLibrary.panel.noMatches') }}</p>
      </template>
      <p v-else class="text-sm text-muted" data-testid="no-creatures">{{ t('encounterLibrary.panel.noCreatures') }}</p>
      <ul v-if="visibleCreatures.length" :class="listClass">
        <li v-for="creature in visibleCreatures" :key="creature.id" :class="entryClass" data-testid="creature-entry">
          <div :class="rowClass('creature', creature.id)" :draggable="true" data-testid="creature-row" @dragstart="onDragStart($event, { kind: 'creature', id: creature.id })" @dragend="onDragEnd">
            <AppIcon name="grip-vertical" :size="18" :class="gripClass" :title="t('encounterLibrary.panel.dragHandle')" data-testid="drag-handle" />
            <AppIcon name="skull" :size="18" class="shrink-0 text-accent-ink" />
            <div class="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <div class="font-semibold" data-testid="entry-name">{{ creature.name }}</div>
              <div class="text-sm text-muted" data-testid="entry-meta">{{ creatureMeta(creature) }}</div>
              <ul v-if="creature.tags.length" class="mt-1 flex flex-wrap gap-1" :aria-label="t('encounterLibrary.panel.tagList')">
                <li v-for="(tag, index) in creature.tags" :key="index" class="rounded-full bg-soft px-2 text-sm" data-testid="entry-tag">{{ tag }}</li>
              </ul>
            </div>
            <button type="button" :class="addClass" :aria-label="t('encounterLibrary.panel.addToEnemies', { name: creature.name })" data-testid="add-creature-entry" @click="emit('add', { kind: 'creature', id: creature.id })"><AppIcon name="plus" :size="16" class="shrink-0" />{{ t('encounterLibrary.panel.add') }}</button>
            <button type="button" :class="iconButtonClass" :aria-expanded="creatureEditing?.id === creature.id" :aria-label="t('encounterLibrary.panel.editNamed', { name: creature.name })" data-testid="edit-creature" @click="toggleCreatureForm($event, creature.id)"><AppIcon name="pencil" :size="18" /></button>
            <button type="button" :class="iconButtonClass" :aria-label="t('encounterLibrary.panel.deleteNamed', { name: creature.name })" data-testid="delete-creature" @click="removeCreature(creature.id)"><AppIcon name="trash-2" :size="18" /></button>
          </div>
          <CreatureForm v-if="creatureEditing?.id === creature.id" class="mt-2 mr-1 mb-2" :creature="creature" :cr-options="crOptions" :error="creatureError" @save="saveCreature" @cancel="closeCreatureForm" />
        </li>
      </ul>
      <p v-if="creaturesFull" role="status" class="text-sm text-muted" data-testid="creature-limit">{{ t('encounterLibrary.errors.creatureLimit', { max: LIBRARY_LIMITS.creatures }) }}</p>
    </div>

    <div class="mt-3 flex items-center gap-2">
      <button v-if="section === 'characters'" ref="addCharacterButton" type="button" :class="[buttonClass, 'min-w-0 flex-1']" :disabled="charactersFull" :aria-expanded="characterEditing !== null && characterEditing.id === undefined" data-testid="new-character" @click="toggleCharacterForm($event)"><AppIcon name="plus" :size="18" class="shrink-0" /><span class="truncate">{{ t('encounterLibrary.panel.addCharacter') }}</span></button>
      <button v-else-if="section === 'parties'" ref="addPartyButton" type="button" :class="[buttonClass, 'min-w-0 flex-1']" :disabled="partiesFull" :aria-expanded="partyEditing !== null && partyEditing.id === undefined" data-testid="new-party" @click="togglePartyForm($event)"><AppIcon name="plus" :size="18" class="shrink-0" /><span class="truncate">{{ t('encounterLibrary.panel.addParty') }}</span></button>
      <button v-else ref="addCreatureButton" type="button" :class="[buttonClass, 'min-w-0 flex-1']" :disabled="creaturesFull" :aria-expanded="creatureEditing !== null && creatureEditing.id === undefined" data-testid="new-creature" @click="toggleCreatureForm($event)"><AppIcon name="plus" :size="18" class="shrink-0" /><span class="truncate">{{ t('encounterLibrary.panel.addCreature') }}</span></button>
      <button type="button" :class="backupButtonClass" :aria-label="t('encounterLibrary.panel.export')" :title="t('encounterLibrary.panel.export')" data-testid="library-export" @click="store.exportJson()"><AppIcon name="download" :size="18" /></button>
      <button ref="importButton" type="button" :class="backupButtonClass" :aria-label="t('encounterLibrary.panel.import')" :title="t('encounterLibrary.panel.import')" data-testid="library-import" @click="fileInput?.click()"><AppIcon name="upload" :size="18" /></button>
      <input ref="fileInput" type="file" accept="application/json,.json" class="hidden" data-testid="library-import-input" @change="onFile">
    </div>

    <details class="mt-3 text-sm" data-testid="library-backup">
      <summary class="min-h-11 cursor-pointer py-2.5 text-muted">{{ t('encounterLibrary.panel.backupOptions') }}</summary>
      <div class="space-y-3">
        <fieldset class="min-w-0">
          <legend class="text-sm text-muted">{{ t('encounterLibrary.panel.importMode') }}</legend>
          <label class="flex min-h-11 items-center gap-2 text-sm"><input v-model="importMode" type="radio" name="lib-import-mode" value="merge" :class="radioClass">{{ t('encounterLibrary.panel.modeMerge') }}</label>
          <label class="flex min-h-11 items-center gap-2 text-sm"><input v-model="importMode" type="radio" name="lib-import-mode" value="replace" :class="radioClass">{{ t('encounterLibrary.panel.modeReplace') }}</label>
        </fieldset>
        <button ref="deleteButton" type="button" :class="buttonClass" :disabled="isEmpty" data-testid="library-clear" @click="ask('clear')"><AppIcon name="trash-2" :size="16" class="shrink-0" />{{ t('encounterLibrary.panel.deleteAll') }}</button>
      </div>
    </details>

    <div v-if="confirming" role="alertdialog" aria-labelledby="lib-confirm-text" class="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger bg-raised p-3" data-testid="library-confirm" @keydown.esc="endConfirmation">
      <p id="lib-confirm-text" class="min-w-0 text-sm [overflow-wrap:anywhere]">{{ confirming === 'clear' ? t('encounterLibrary.panel.clearPrompt') : t('encounterLibrary.panel.replacePrompt', { file: pendingFile?.name ?? '' }) }}</p>
      <div class="flex flex-wrap gap-2">
        <button ref="cancelButton" type="button" :class="buttonClass" data-testid="library-confirm-cancel" @click="endConfirmation">{{ t('encounterLibrary.panel.cancel') }}</button>
        <button type="button" class="flex min-h-11 items-center rounded-lg bg-danger px-4 text-sm font-medium text-bg" data-testid="library-confirm-ok" @click="confirm">{{ confirming === 'clear' ? t('encounterLibrary.panel.deleteAll') : t('encounterLibrary.panel.replace') }}</button>
      </div>
    </div>

    <div aria-live="polite">
      <div v-if="outcome" :role="outcome.ok ? undefined : 'alert'" class="mt-3 flex items-start justify-between gap-2 rounded-xl border bg-raised py-1 pr-1 pl-3 text-sm" :class="outcome.ok ? 'border-line' : 'border-danger text-danger'" :data-testid="outcome.ok ? 'library-result' : 'library-error'">
        <p class="flex min-w-0 items-start gap-2 py-3 [overflow-wrap:anywhere]"><AppIcon :name="outcome.ok ? 'circle-check' : 'circle-alert'" :size="16" class="mt-0.5 shrink-0" />{{ outcome.text }}</p>
        <button type="button" :class="iconButtonClass" :aria-label="t('encounterLibrary.panel.dismiss')" data-testid="library-dismiss" @click="outcome = null"><AppIcon name="x" :size="16" /></button>
      </div>
    </div>
  </div>
</template>
