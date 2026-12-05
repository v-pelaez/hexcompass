<script setup lang="ts">
import { LIBRARY_LIMITS, partyToRows, rowsToCharacters } from '~~/core/library'
import type { EncounterLibrary } from '~/composables/useEncounterLibrary'
import { applyParty, type EncounterState } from './encounterState'
import { buttonClass, fieldClass } from './library/styles'
import { numberInputClass, setNumber } from './numberInput'

const props = defineProps<{
  store: EncounterLibrary
  // Highest level of the system's tables
  maxLevel: number
}>()
const state = defineModel<EncounterState>({ required: true })

const { t } = useI18n()

const addGroup = () => state.value.party.push({ level: 1, count: 1 })
const removeGroup = (index: number) => state.value.party.splice(index, 1)

const parties = computed(() => props.store.library.value.parties)
const selectedId = ref('')
const selected = computed(() => parties.value.find(party => party.id === selectedId.value))
// The selected party may be deleted in the library panel
watch(parties, () => { if (!selected.value) selectedId.value = '' })

const notice = ref<{ ok: boolean, text: string } | null>(null)

function useSelected() {
  if (!selected.value) return
  const rows = partyToRows(selected.value)
  state.value = applyParty(state.value, rows, props.maxLevel)
  // A library party may hold levels that this system's tables do not reach
  notice.value = rows.some(row => row.level > props.maxLevel)
    ? { ok: true, text: t('encounter.partyLevelsLowered', { max: props.maxLevel }) }
    : null
}

const characterCount = computed(() => state.value.party.reduce((sum, group) => sum + group.count, 0))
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
  const saved = props.store.addParty({ name, characters: rowsToCharacters(state.value.party, () => crypto.randomUUID()) })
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
  <section aria-labelledby="enc-party-title">
    <h2 id="enc-party-title" class="mb-2 font-semibold flex items-center gap-2"><AppIcon name="both" :size="18" class="shrink-0 text-accent-ink" />{{ t('encounter.party') }}</h2>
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
        <button type="button" :class="buttonClass" @click="removeGroup(index)"><AppIcon name="x" :size="16" class="shrink-0" />
          {{ t('encounter.remove') }}<span class="sr-only">{{ ` ${t('encounter.partyGroup', { n: index + 1 })}` }}</span>
        </button>
      </li>
    </ul>
    <button type="button" :class="[buttonClass, 'mt-2']" data-testid="add-party" @click="addGroup"><AppIcon name="plus" :size="18" class="shrink-0" />{{ t('encounter.addParty') }}</button>

    <div class="mt-3 flex flex-wrap items-end gap-2">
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
  </section>
</template>
