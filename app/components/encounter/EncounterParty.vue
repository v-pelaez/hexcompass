<script setup lang="ts">
import { LIBRARY_LIMITS } from '~~/core/library'
import type { EncounterLibrary } from '~/composables/useEncounterLibrary'
import type { LibraryParty, SavedCharacter } from '~~/core/library'
import { addCharacterFromLibrary, applySavedParty, charactersFor, partySize, setPartyMode, type EncounterState, type PartyMode } from './encounterState'
import { buttonClass, fieldClass, iconButtonClass } from './library/styles'
import { numberInputClass, setNumber } from './numberInput'

const props = defineProps<{
  store: EncounterLibrary
  // Highest level of the system's tables
  maxLevel: number
  // Kind of library entry being dragged, if any: the section shows whether it accepts it
  dragKind?: 'character' | 'party' | 'creature' | null
}>()
const state = defineModel<EncounterState>({ required: true })

const { t } = useI18n()

const notice = ref<{ ok: boolean, text: string } | null>(null)

const modes = [{ id: 'groups', label: 'encounter.modeGroups' }, { id: 'individuals', label: 'encounter.modeCharacters' }] as const

function chooseMode(mode: PartyMode) {
  if (mode === state.value.partyMode) return
  const next = setPartyMode(state.value, mode)
  const max = LIBRARY_LIMITS.partyCharacters
  notice.value = next === state.value
    ? { ok: false, text: t('encounter.tooManyForCharacters', { max, n: partySize(state.value) }) }
    : null
  state.value = next
}

const addGroup = () => state.value.party.push({ level: 1, count: 1 })
const removeGroup = (index: number) => state.value.party.splice(index, 1)

const isPartyFull = computed(() => state.value.characters.length >= LIBRARY_LIMITS.partyCharacters)
const list = ref<HTMLUListElement>()
const focusCharacter = (index: number) => nextTick(() => list.value?.querySelectorAll<HTMLInputElement>('[data-field="character-name"]')[index]?.focus())
function addCharacter() {
  if (isPartyFull.value) return
  // A new character starts at the level of the last one, the usual case
  state.value.characters.push({ level: state.value.characters.at(-1)?.level ?? 1 })
  focusCharacter(state.value.characters.length - 1)
}
function removeCharacter(index: number) {
  state.value.characters.splice(index, 1)
  focusCharacter(Math.min(index, state.value.characters.length - 1))
}

const parties = computed(() => props.store.library.value.parties)
const selectedId = ref('')
const selected = computed(() => parties.value.find(party => party.id === selectedId.value))
// The selected party may be deleted in the library panel
watch(parties, () => { if (!selected.value) selectedId.value = '' })

function loadParty(party: LibraryParty) {
  const { name, characters } = party
  state.value = applySavedParty(state.value, characters, props.maxLevel)
  const hidesNames = state.value.partyMode === 'groups' && characters.some(item => item.name || item.className)
  const text = t(hidesNames ? 'encounter.partyLoadedGrouped' : 'encounter.partyLoaded', { name })
  // A library party may hold levels that this system's tables do not reach
  const lowered = characters.some(item => item.level > props.maxLevel)
  notice.value = { ok: true, text: lowered ? `${text} ${t('encounter.partyLevelsLowered', { max: props.maxLevel })}` : text }
}
function useSelected() {
  if (selected.value) loadParty(selected.value)
}

/** Adds a library character as a row of the party, switching from groups to characters if needed. */
function addSavedCharacter(character: SavedCharacter) {
  const next = addCharacterFromLibrary(state.value, character, props.maxLevel)
  if (next === state.value) {
    notice.value = { ok: false, text: state.value.partyMode === 'groups' && partySize(state.value) > LIBRARY_LIMITS.partyCharacters
      ? t('encounter.tooManyForCharacters', { max: LIBRARY_LIMITS.partyCharacters, n: partySize(state.value) })
      : t('encounter.partyFull', { max: LIBRARY_LIMITS.partyCharacters }) }
    return
  }
  state.value = next
  notice.value = { ok: true, text: t('encounter.characterAdded', { name: character.name }) }
}
defineExpose({ loadParty, addSavedCharacter })

const dropState = computed(() => props.dragKind === 'character' || props.dragKind === 'party' ? 'valid' : props.dragKind === 'creature' ? 'refused' : null)

const characterCount = computed(() => partySize(state.value))
const isFull = computed(() => parties.value.length >= LIBRARY_LIMITS.parties)

// First "Party N" that no saved party is using
function freeName(): string {
  const used = new Set(parties.value.map(party => party.name))
  let number = 1
  while (used.has(t('encounter.defaultPartyName', { n: number }))) number++
  return t('encounter.defaultPartyName', { n: number })
}

function saveCurrent() {
  const total = characterCount.value
  const name = freeName()
  const current = state.value.partyMode === 'individuals' ? state.value.characters : charactersFor(state.value.party, state.value.characters)
  const characters = current.map((item) => {
    const characterName = item.name?.trim()
    const className = item.className?.trim()
    return { id: crypto.randomUUID(), ...(characterName ? { name: characterName } : {}), ...(className ? { className } : {}), level: item.level }
  })
  const saved = props.store.addParty({ name, characters })
  if (!saved.ok) {
    notice.value = { ok: false, text: saved.error }
    return
  }
  selectedId.value = saved.id
  const text = t('encounter.partySaved', { name })
  const max = LIBRARY_LIMITS.partyCharacters
  notice.value = { ok: true, text: total > max ? `${text} ${t('encounter.partyTruncated', { max })}` : text }
}
</script>

<template>
  <ToolSection
    :title="t('encounter.party')"
    :step="1"
    data-testid="party-section"
    :data-drop="dropState ?? undefined"
    :class="dropState === 'valid' ? 'bg-soft! outline-2 -outline-offset-2 outline-accent outline-dashed' : dropState === 'refused' ? 'opacity-60 outline-2 -outline-offset-2 outline-danger outline-dashed' : ''"
  >
    <p v-if="dropState === 'refused'" class="mb-2 text-sm font-medium text-danger" data-testid="drop-refused">{{ t('encounter.dropOnlyEnemies') }}</p>
    <GuideHint>{{ t('encounter.hintParty') }}</GuideHint>
    <template #help>
      <div role="group" :aria-label="t('encounter.modeLabel')" class="flex w-full gap-0.5 rounded-full border border-line bg-panel p-0.5 sm:ml-auto sm:w-auto">
        <button v-for="mode in modes" :key="mode.id" type="button" class="min-h-11 flex-1 rounded-full px-4 text-sm" :class="state.partyMode === mode.id ? 'bg-accent font-semibold text-on-accent' : 'text-muted'" :aria-pressed="state.partyMode === mode.id" :data-testid="`party-mode-${mode.id}`" @click="chooseMode(mode.id)">{{ t(mode.label) }}</button>
      </div>
    </template>

    <template v-if="state.partyMode === 'groups'">
      <ul class="space-y-2" data-testid="party">
        <li v-for="(group, index) in state.party" :key="index" class="flex flex-wrap items-end gap-2">
          <div>
            <label :for="`enc-level-${index}`" class="block text-sm text-muted">{{ t('encounter.level') }}</label>
            <input :id="`enc-level-${index}`" type="number" inputmode="numeric" min="1" :max="maxLevel" :value="group.level" :class="numberInputClass" @input="setNumber($event, v => group.level = Math.max(1, v), 30)">
          </div>
          <div>
            <label :for="`enc-pcount-${index}`" class="block text-sm text-muted">{{ t('encounter.characters') }}</label>
            <input :id="`enc-pcount-${index}`" type="number" inputmode="numeric" min="0" :value="group.count" :class="numberInputClass" @input="setNumber($event, v => group.count = v)">
          </div>
          <button type="button" :class="iconButtonClass" :aria-label="`${t('encounter.remove')} ${t('encounter.partyGroup', { n: index + 1 })}`" data-testid="remove-group" @click="removeGroup(index)"><AppIcon name="x" :size="18" /></button>
        </li>
      </ul>
      <button type="button" :class="[buttonClass, 'mt-2']" data-testid="add-party" @click="addGroup"><AppIcon name="plus" :size="18" class="shrink-0" />{{ t('encounter.addParty') }}</button>
    </template>

    <template v-else>
      <p class="mb-2 text-sm text-muted">{{ t('encounter.charactersHint') }}</p>
      <ul ref="list" class="space-y-2" data-testid="characters">
        <li v-for="(character, index) in state.characters" :key="index" class="grid grid-cols-[minmax(0,1fr)_4rem_2.75rem] items-end gap-2 rounded-xl border border-line bg-raised p-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_4.5rem_2.75rem]">
          <div class="col-span-full min-w-0 sm:col-span-1">
            <label :for="`enc-char-name-${index}`" class="block text-sm text-muted">{{ t('encounter.characterName') }}</label>
            <input :id="`enc-char-name-${index}`" v-model="character.name" data-field="character-name" type="text" :maxlength="LIBRARY_LIMITS.nameLength" :placeholder="t('encounter.characterPlaceholder', { n: index + 1 })" autocomplete="off" :class="fieldClass">
          </div>
          <div class="min-w-0">
            <label :for="`enc-char-class-${index}`" class="block text-sm text-muted">{{ t('encounter.className') }}</label>
            <input :id="`enc-char-class-${index}`" v-model="character.className" type="text" :maxlength="LIBRARY_LIMITS.classNameLength" autocomplete="off" :class="fieldClass">
          </div>
          <div class="min-w-0">
            <label :for="`enc-char-level-${index}`" class="block text-sm text-muted">{{ t('encounter.level') }}</label>
            <input :id="`enc-char-level-${index}`" type="number" inputmode="numeric" min="1" :max="maxLevel" :value="character.level" :class="fieldClass" @input="setNumber($event, v => character.level = Math.max(1, v), 30)">
          </div>
          <button type="button" :class="iconButtonClass" :aria-label="t('encounter.removeCharacter', { n: index + 1 })" data-testid="remove-character" @click="removeCharacter(index)"><AppIcon name="x" :size="18" /></button>
        </li>
      </ul>
      <div class="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" :class="buttonClass" :disabled="isPartyFull" data-testid="add-character" @click="addCharacter"><AppIcon name="plus" :size="18" class="shrink-0" />{{ t('encounter.addCharacter') }}</button>
        <span class="text-sm text-muted" data-testid="character-count">{{ t('encounter.characterCount', { n: state.characters.length, max: LIBRARY_LIMITS.partyCharacters }) }}</span>
      </div>
    </template>

    <div class="mt-3 flex flex-wrap items-end gap-2 border-t border-line pt-3">
      <template v-if="parties.length">
        <div class="min-w-0 flex-[1_1_12rem]">
          <label for="enc-saved-party" class="block text-sm text-muted">{{ t('encounter.savedParty') }}</label>
          <select id="enc-saved-party" v-model="selectedId" :class="fieldClass">
            <option value="" disabled>{{ t('encounter.chooseParty') }}</option>
            <option v-for="party in parties" :key="party.id" :value="party.id">{{ party.name }}</option>
          </select>
        </div>
        <button type="button" :class="buttonClass" :disabled="!selected" data-testid="use-party" @click="useSelected"><AppIcon name="users" :size="16" class="shrink-0" />{{ t('encounter.useParty') }}</button>
      </template>
      <button type="button" :class="buttonClass" :disabled="isFull || !characterCount" data-testid="save-party" @click="saveCurrent"><AppIcon name="book-open" :size="16" class="shrink-0" />{{ t('encounter.saveParty') }}</button>
    </div>
    <p v-if="isFull" class="mt-1 text-sm text-muted" data-testid="save-party-full">{{ t('encounterLibrary.errors.partyLimit', { max: LIBRARY_LIMITS.parties }) }}</p>
    <div aria-live="polite">
      <p v-if="notice" class="mt-2 flex items-start gap-2 text-sm [overflow-wrap:anywhere]" :class="{ 'text-danger': !notice.ok }" data-testid="party-notice">
        <AppIcon :name="notice.ok ? 'circle-check' : 'circle-alert'" :size="16" class="mt-0.5 shrink-0" />{{ notice.text }}
      </p>
    </div>
  </ToolSection>
</template>
