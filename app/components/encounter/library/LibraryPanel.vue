<script setup lang="ts">
import { xpOfCr } from '~~/core/encounter'
import { filterCreatures, LIBRARY_LIMITS, type LibraryCharacter, type LibraryCreature } from '~~/core/library'
import type { CreatureInput, EncounterLibrary, LibraryImportMode, PartyInput } from '~/composables/useEncounterLibrary'
import CreatureForm from './CreatureForm.vue'
import PartyForm from './PartyForm.vue'
import { buttonClass, fieldClass, iconButtonClass } from './styles'

const props = defineProps<{
  // Created once by the parent and shared: two instances would overwrite each other's changes
  store: EncounterLibrary
  // CRs of the system's profile, already in numeric order, and the XP of each one
  crOptions: readonly string[]
  xpByCr: Readonly<Record<string, number>>
}>()

const { t, n } = useI18n()
const creatures = computed(() => props.store.library.value.creatures)
const parties = computed(() => props.store.library.value.parties)
const isEmpty = computed(() => !creatures.value.length && !parties.value.length)

const sections = ['creatures', 'parties'] as const
type Section = (typeof sections)[number]
const section = ref<Section>('creatures')
const sectionLabel = (id: Section) => (id === 'creatures'
  ? t('encounterLibrary.panel.myCreatures', { n: creatures.value.length })
  : t('encounterLibrary.panel.myParties', { n: parties.value.length }))

const creaturesFull = computed(() => creatures.value.length >= LIBRARY_LIMITS.creatures)
const partiesFull = computed(() => parties.value.length >= LIBRARY_LIMITS.parties)

// Open form of a list: `{}` creates a new entry, `{ id }` edits one
interface Editing { id?: string }
function useEntryForm() {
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
    nextTick(() => opener?.focus())
  }
  return { editing, error, toggle, close }
}
const { editing: creatureEditing, error: creatureError, toggle: toggleCreatureForm, close: closeCreatureForm } = useEntryForm()
const { editing: partyEditing, error: partyError, toggle: togglePartyForm, close: closePartyForm } = useEntryForm()

const query = ref('')
const visibleCreatures = computed(() => {
  const matches = new Set(filterCreatures(creatures.value, query.value).map(item => item.id))
  // The creature being edited stays listed so that filtering does not discard its form
  return creatures.value.filter(item => matches.has(item.id) || item.id === creatureEditing.value?.id)
})

function saveCreature(input: CreatureInput) {
  const id = creatureEditing.value?.id
  const saved = id === undefined ? props.store.addCreature(input) : props.store.updateCreature(id, input)
  if (!saved.ok) {
    creatureError.value = saved.error
    return
  }
  // A new creature must not be hidden by the current filter
  if (id === undefined) query.value = ''
  closeCreatureForm()
}
function saveParty(input: PartyInput) {
  const id = partyEditing.value?.id
  const saved = id === undefined ? props.store.addParty(input) : props.store.updateParty(id, input)
  if (!saved.ok) {
    partyError.value = saved.error
    return
  }
  closePartyForm()
}

const addCreatureButton = ref<HTMLButtonElement>()
const addPartyButton = ref<HTMLButtonElement>()
// The pressed delete button disappears with its entry: the focus moves to the add button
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
function characterLine(character: LibraryCharacter, index: number): string {
  return [
    character.name || t('encounterLibrary.partyForm.character', { n: index + 1 }),
    character.className,
    t('encounterLibrary.panel.metaLevel', { level: character.level }),
  ].filter(Boolean).join(' · ')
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

const entryClass = 'rounded-xl border border-line bg-raised py-2 pr-2 pl-3'
const radioClass = 'size-4 shrink-0 accent-accent'
</script>

<template>
  <section aria-labelledby="lib-title" class="min-w-0" data-testid="library-panel">
    <div class="flex flex-wrap items-center gap-2">
      <AppIcon name="book-open" :size="22" class="shrink-0 text-accent-ink" />
      <h2 id="lib-title" class="text-xl font-semibold">{{ t('encounterLibrary.panel.title') }}</h2>
      <span class="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted" data-testid="library-tag">{{ t('encounter.libraryTag') }}</span>
    </div>
    <p class="mt-1 text-sm text-muted">{{ t('encounterLibrary.panel.hint') }}</p>

    <div class="mt-3 flex flex-wrap gap-2" role="group" :aria-label="t('encounterLibrary.panel.sections')">
      <button
        v-for="id in sections"
        :key="id"
        type="button"
        :aria-pressed="section === id"
        class="min-h-11 rounded-full border px-4 text-sm"
        :class="section === id ? 'border-accent bg-accent text-on-accent' : 'border-line bg-raised hover:bg-panel'"
        :data-testid="`section-${id}`"
        @click="section = id"
      >{{ sectionLabel(id) }}</button>
    </div>

    <!-- Both lists stay mounted so that switching sections keeps a half-filled form -->
    <div v-show="section === 'creatures'" class="mt-3 space-y-3" data-testid="library-creatures">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button ref="addCreatureButton" type="button" :class="buttonClass" :disabled="creaturesFull" :aria-expanded="creatureEditing !== null && creatureEditing.id === undefined" data-testid="new-creature" @click="toggleCreatureForm($event)"><AppIcon name="plus" :size="18" class="shrink-0" />{{ t('encounterLibrary.panel.addCreature') }}</button>
        <span class="text-sm text-muted" data-testid="creature-usage">{{ t('encounterLibrary.panel.usage', { n: creatures.length, max: LIBRARY_LIMITS.creatures }) }}</span>
      </div>
      <p v-if="creaturesFull" role="status" class="text-sm text-muted" data-testid="creature-limit">{{ t('encounterLibrary.errors.creatureLimit', { max: LIBRARY_LIMITS.creatures }) }}</p>
      <CreatureForm v-if="creatureEditing && creatureEditing.id === undefined" key="new" :cr-options="crOptions" :error="creatureError" @save="saveCreature" @cancel="closeCreatureForm" />

      <div v-if="creatures.length">
        <label for="lib-filter" class="block text-sm text-muted">{{ t('encounterLibrary.panel.filter') }}</label>
        <input id="lib-filter" v-model="query" type="search" autocomplete="off" :class="fieldClass">
      </div>
      <p v-if="!creatures.length" class="text-sm text-muted" data-testid="no-creatures">{{ t('encounterLibrary.panel.noCreatures') }}</p>
      <p v-else-if="!visibleCreatures.length" role="status" class="text-sm text-muted" data-testid="no-matches">{{ t('encounterLibrary.panel.noMatches') }}</p>
      <ul class="grid items-start gap-2 md:grid-cols-2">
        <li v-for="creature in visibleCreatures" :key="creature.id" :class="entryClass" data-testid="creature-entry">
          <div class="flex items-start gap-1">
            <div class="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <div class="font-semibold" data-testid="entry-name">{{ creature.name }}</div>
              <div class="text-sm text-muted" data-testid="entry-meta">{{ creatureMeta(creature) }}</div>
              <ul v-if="creature.tags.length" class="mt-1 flex flex-wrap gap-1" :aria-label="t('encounterLibrary.panel.tagList')">
                <li v-for="(tag, index) in creature.tags" :key="index" class="rounded-full bg-soft px-2 text-sm" data-testid="entry-tag">{{ tag }}</li>
              </ul>
            </div>
            <button type="button" :class="iconButtonClass" :aria-expanded="creatureEditing?.id === creature.id" :aria-label="t('encounterLibrary.panel.editNamed', { name: creature.name })" data-testid="edit-creature" @click="toggleCreatureForm($event, creature.id)"><AppIcon name="pencil" :size="18" /></button>
            <button type="button" :class="iconButtonClass" :aria-label="t('encounterLibrary.panel.deleteNamed', { name: creature.name })" data-testid="delete-creature" @click="removeCreature(creature.id)"><AppIcon name="trash-2" :size="18" /></button>
          </div>
          <CreatureForm v-if="creatureEditing?.id === creature.id" class="mt-2 mr-1 mb-1" :creature="creature" :cr-options="crOptions" :error="creatureError" @save="saveCreature" @cancel="closeCreatureForm" />
        </li>
      </ul>
    </div>

    <div v-show="section === 'parties'" class="mt-3 space-y-3" data-testid="library-parties">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button ref="addPartyButton" type="button" :class="buttonClass" :disabled="partiesFull" :aria-expanded="partyEditing !== null && partyEditing.id === undefined" data-testid="new-party" @click="togglePartyForm($event)"><AppIcon name="plus" :size="18" class="shrink-0" />{{ t('encounterLibrary.panel.addParty') }}</button>
        <span class="text-sm text-muted" data-testid="party-usage">{{ t('encounterLibrary.panel.usage', { n: parties.length, max: LIBRARY_LIMITS.parties }) }}</span>
      </div>
      <p v-if="partiesFull" role="status" class="text-sm text-muted" data-testid="party-limit">{{ t('encounterLibrary.errors.partyLimit', { max: LIBRARY_LIMITS.parties }) }}</p>
      <PartyForm v-if="partyEditing && partyEditing.id === undefined" key="new" :error="partyError" @save="saveParty" @cancel="closePartyForm" />

      <p v-if="!parties.length" class="text-sm text-muted" data-testid="no-parties">{{ t('encounterLibrary.panel.noParties') }}</p>
      <ul class="grid items-start gap-2 md:grid-cols-2">
        <li v-for="party in parties" :key="party.id" :class="entryClass" data-testid="party-entry">
          <div class="flex items-start gap-1">
            <div class="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <div class="font-semibold" data-testid="entry-name">{{ party.name }}</div>
              <ul class="text-sm text-muted">
                <li v-for="(character, index) in party.characters" :key="character.id" data-testid="entry-character">{{ characterLine(character, index) }}</li>
              </ul>
            </div>
            <button type="button" :class="iconButtonClass" :aria-expanded="partyEditing?.id === party.id" :aria-label="t('encounterLibrary.panel.editNamed', { name: party.name })" data-testid="edit-party" @click="togglePartyForm($event, party.id)"><AppIcon name="pencil" :size="18" /></button>
            <button type="button" :class="iconButtonClass" :aria-label="t('encounterLibrary.panel.deleteNamed', { name: party.name })" data-testid="delete-party" @click="removeParty(party.id)"><AppIcon name="trash-2" :size="18" /></button>
          </div>
          <PartyForm v-if="partyEditing?.id === party.id" class="mt-2 mr-1 mb-1" :party="party" :error="partyError" @save="saveParty" @cancel="closePartyForm" />
        </li>
      </ul>
    </div>

    <div class="mt-4 space-y-3 border-t border-line pt-3">
      <h3 class="text-sm font-semibold">{{ t('encounterLibrary.panel.backup') }}</h3>
      <fieldset class="min-w-0">
        <legend class="text-sm text-muted">{{ t('encounterLibrary.panel.importMode') }}</legend>
        <label class="flex min-h-11 items-center gap-2 text-sm"><input v-model="importMode" type="radio" name="lib-import-mode" value="merge" :class="radioClass">{{ t('encounterLibrary.panel.modeMerge') }}</label>
        <label class="flex min-h-11 items-center gap-2 text-sm"><input v-model="importMode" type="radio" name="lib-import-mode" value="replace" :class="radioClass">{{ t('encounterLibrary.panel.modeReplace') }}</label>
      </fieldset>
      <div class="flex flex-wrap gap-2">
        <button type="button" :class="buttonClass" data-testid="library-export" @click="store.exportJson()"><AppIcon name="download" :size="16" class="shrink-0" />{{ t('encounterLibrary.panel.export') }}</button>
        <button ref="importButton" type="button" :class="buttonClass" data-testid="library-import" @click="fileInput?.click()"><AppIcon name="upload" :size="16" class="shrink-0" />{{ t('encounterLibrary.panel.import') }}</button>
        <input ref="fileInput" type="file" accept="application/json,.json" class="hidden" data-testid="library-import-input" @change="onFile">
        <button ref="deleteButton" type="button" :class="buttonClass" :disabled="isEmpty" data-testid="library-clear" @click="ask('clear')"><AppIcon name="trash-2" :size="16" class="shrink-0" />{{ t('encounterLibrary.panel.deleteAll') }}</button>
      </div>

      <div v-if="confirming" role="alertdialog" aria-labelledby="lib-confirm-text" class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger bg-raised p-3" data-testid="library-confirm" @keydown.esc="endConfirmation">
        <p id="lib-confirm-text" class="min-w-0 text-sm [overflow-wrap:anywhere]">{{ confirming === 'clear' ? t('encounterLibrary.panel.clearPrompt') : t('encounterLibrary.panel.replacePrompt', { file: pendingFile?.name ?? '' }) }}</p>
        <div class="flex flex-wrap gap-2">
          <button ref="cancelButton" type="button" :class="buttonClass" data-testid="library-confirm-cancel" @click="endConfirmation">{{ t('encounterLibrary.panel.cancel') }}</button>
          <button type="button" class="flex min-h-11 items-center rounded-lg bg-danger px-4 text-sm font-medium text-bg" data-testid="library-confirm-ok" @click="confirm">{{ confirming === 'clear' ? t('encounterLibrary.panel.deleteAll') : t('encounterLibrary.panel.replace') }}</button>
        </div>
      </div>

      <div aria-live="polite">
        <div v-if="outcome" :role="outcome.ok ? undefined : 'alert'" class="flex items-start justify-between gap-2 rounded-xl border bg-raised py-1 pr-1 pl-3 text-sm" :class="outcome.ok ? 'border-line' : 'border-danger text-danger'" :data-testid="outcome.ok ? 'library-result' : 'library-error'">
          <p class="flex min-w-0 items-start gap-2 py-3 [overflow-wrap:anywhere]"><AppIcon :name="outcome.ok ? 'circle-check' : 'circle-alert'" :size="16" class="mt-0.5 shrink-0" />{{ outcome.text }}</p>
          <button type="button" :class="iconButtonClass" :aria-label="t('encounterLibrary.panel.dismiss')" data-testid="library-dismiss" @click="outcome = null"><AppIcon name="x" :size="16" /></button>
        </div>
      </div>
    </div>
  </section>
</template>
