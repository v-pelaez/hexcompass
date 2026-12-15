<script setup lang="ts">
import { evaluateEncounter, xpOfCr, type EncounterRules } from '~~/core/encounter'
import { LIBRARY_LIMITS, type LibraryCreature } from '~~/core/library'
import type { SystemSummary } from '~/utils/systems'
import EncounterParty from './EncounterParty.vue'
import LibraryPanel from './library/LibraryPanel.vue'
import { dropSide, type EntryRef } from './library/entryRef'
import { buttonClass } from './library/styles'
import { numberInputClass, setNumber } from './numberInput'
import {
  addCustom, addFromLibrary, decrement, defaultEncounterState, encounterStateSchema, increment, linkRow,
  newEnemy, partyGroups, refreshSnapshots, resolveRows, type EnemyRow,
} from './encounterState'

const props = defineProps<{
  systemId: string
  rules: EncounterRules
  systems: readonly SystemSummary[]
}>()
const emit = defineEmits<{ 'update:systemId': [id: string] }>()

const { t, n, locale } = useI18n()
const state = useToolState('encounter', props.systemId, {
  defaults: defaultEncounterState,
  schema: encounterStateSchema,
  label: t('encounter.stateLabel'),
})

// The only instance of the screen: whatever needs the library gets this one
const library = useEncounterLibrary(props.systemId)
const creatures = computed(() => library.library.value.creatures)
const creaturesById = computed(() => new Map(creatures.value.map(creature => [creature.id, creature])))

// Linked rows follow the library: this is what is shown and calculated
const rows = computed(() => resolveRows(state.data.value, creaturesById.value))
// Their saved values are brought up to date, so that they survive the creature being deleted.
// A library that has not loaded yet is empty, which leaves every row as it is
watch([creaturesById, () => state.data.value], () => {
  state.data.value = refreshSnapshots(state.data.value, creaturesById.value)
})

const result = computed(() => evaluateEncounter(
  props.rules,
  partyGroups(state.data.value),
  rows.value.map(row => row.mode === 'xp' ? { xp: row.xp, count: row.count } : { cr: row.cr, count: row.count }),
))
const labels = computed(() => Object.fromEntries(props.rules.difficulties.map(item => [item.id, (locale.value === 'es' ? item.label.es : undefined) ?? item.label.en])))
// Numeric order of CRs: 0, 1/8, 1/4, 1/2, 1, 2...
const crOptions = computed(() => Object.keys(props.rules.xpByCr).sort((a, b) => crValue(a) - crValue(b)))
function crValue(cr: string): number {
  const [top, bottom] = cr.split('/')
  return bottom ? Number(top) / Number(bottom) : Number(top)
}
const maxLevel = computed(() => Math.max(...Object.keys(props.rules.model === 'xp-thresholds-multiplier' ? props.rules.thresholdsByLevel : props.rules.budgetByLevel).map(Number)))

// "CR 2 · 450 XP", "450 XP" or a note that the system gives that CR no XP
function valueText({ mode, cr = '', xp = 0 }: Pick<LibraryCreature, 'mode' | 'cr' | 'xp'>): string {
  if (mode === 'xp') return t('encounter.rowXp', { xp: n(xp) })
  const listed = xpOfCr(props.rules.xpByCr, cr)
  return listed === undefined ? t('encounter.rowUnknownCr', { cr }) : t('encounter.rowCr', { cr, xp: n(listed) })
}

const pickerOptions = computed(() => creatures.value.map(creature => ({
  id: creature.id,
  label: creature.name,
  detail: [valueText(creature), creature.tags.join(', ')].filter(Boolean).join(' · '),
  icon: 'book-open' as const,
})))

// Rows are linked to a library creature, custom (named) or manual (plain CR/XP fields).
// A row whose creature was deleted counts as custom, so it can be saved again
type RowView = { row: EnemyRow, index: number } & ({ kind: 'manual' } | { kind: 'linked' | 'custom', name: string, meta: string })
const rowViews = computed<RowView[]>(() => rows.value.map((row, index) => {
  if (row.name === undefined) return { row, index, kind: 'manual' }
  const kind = row.libraryId !== undefined && creaturesById.value.has(row.libraryId) ? 'linked' : 'custom'
  const meta = t(kind === 'linked' ? 'encounter.rowLinked' : 'encounter.rowCustom', { value: valueText(row) })
  return { row, index, kind, name: row.name, meta }
}))

function pickCreature(id: string) {
  const creature = creaturesById.value.get(id)
  if (creature) state.data.value = addFromLibrary(state.data.value, creature)
}
const partySection = ref<InstanceType<typeof EncounterParty>>()

// Library entries are added with their button or dropped on the section they belong to
function addEntry({ kind, id }: EntryRef) {
  if (kind === 'creature') return pickCreature(id)
  if (kind === 'character') {
    const character = library.library.value.characters.find(item => item.id === id)
    if (character) partySection.value?.addSavedCharacter(character)
    return
  }
  const party = library.library.value.parties.find(item => item.id === id)
  if (party) partySection.value?.loadParty(party)
}

const dragged = ref<EntryRef | null>(null)
const dragKind = computed(() => dragged.value?.kind ?? null)
const enemiesDrop = computed(() => dragged.value === null ? null : dropSide(dragged.value.kind) === 'enemies' ? 'valid' : 'refused')
function onDragOver(event: DragEvent, side: 'party' | 'enemies') {
  if (!dragged.value) return
  const accepted = dropSide(dragged.value.kind) === side
  // Cancelling the event is what allows the drop
  if (accepted) event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = accepted ? 'copy' : 'none'
}
function onDrop(event: DragEvent, side: 'party' | 'enemies') {
  const entry = dragged.value
  if (!entry) return
  event.preventDefault()
  dragged.value = null
  if (dropSide(entry.kind) === side) addEntry(entry)
}

const stepUp = (index: number) => { state.data.value = increment(state.data.value, index) }
const stepDown = (index: number) => { state.data.value = decrement(state.data.value, index) }

const libraryFull = computed(() => creatures.value.length >= LIBRARY_LIMITS.creatures)
const saveNotice = ref<{ ok: boolean, text: string } | null>(null)
function saveToLibrary(event: Event, row: EnemyRow, index: number) {
  const name = row.name ?? ''
  const saved = library.addCreature({ name, mode: row.mode, tags: [], ...(row.mode === 'cr' ? { cr: row.cr } : { xp: row.xp }) })
  if (!saved.ok) {
    saveNotice.value = { ok: false, text: saved.error }
    return
  }
  const item = (event.currentTarget as HTMLElement).closest('li')
  state.data.value = linkRow(state.data.value, index, saved.id)
  saveNotice.value = { ok: true, text: t('encounter.creatureSaved', { name }) }
  // The pressed button disappears: the focus stays on its row
  nextTick(() => item?.querySelector<HTMLElement>('[data-testid="inc"]')?.focus())
}

const customOpen = ref(false)
const customName = ref('')
const customMode = ref<'cr' | 'xp'>('cr')
const customCr = ref('1')
const customXp = ref(100)
const customNameInput = ref<HTMLInputElement>()
const canAddCustom = computed(() => customName.value.trim().length > 0)
function openCustom() {
  customOpen.value = true
  nextTick(() => customNameInput.value?.focus())
}
function closeCustom() {
  customOpen.value = false
  customName.value = ''
}
function submitCustom() {
  if (!canAddCustom.value) return
  state.data.value = addCustom(state.data.value, customMode.value === 'cr'
    ? { name: customName.value, mode: 'cr', cr: customCr.value }
    : { name: customName.value, mode: 'xp', xp: customXp.value })
  closeCustom()
}

const addEnemy = () => state.data.value.enemies.push(newEnemy())
const removeEnemy = (index: number) => state.data.value.enemies.splice(index, 1)
</script>

<template>
  <ToolPage
    :title="t('tools.encounterDifficulty.name')"
    :lead="t('tools.encounterDifficulty.description')"
    audience-key="nav.gms"
    tool-id="encounterDifficulty"
    :systems="systems"
    :system-id="systemId"
    :import-error="state.importError.value"
    :reset-label="t('encounter.stateLabel')"
    tall-history
    :history-label="t('encounterLibrary.panel.title')"
    @update:system-id="emit('update:systemId', $event)"
    @export="state.exportJson"
    @import="state.importJson"
    @reset="state.reset"
    @dismiss-import-error="state.dismissImportError"
  >
    <template #result>
      <div aria-live="polite" data-testid="result-card">
        <EncounterResult :result="result" :labels="labels" />
      </div>
    </template>

    <template #history>
      <LibraryPanel :key="systemId" :store="library" :cr-options="crOptions" :xp-by-cr="rules.xpByCr" @add="addEntry" @drag="dragged = $event" />
    </template>

    <HowItWorks tool-id="encounterDifficulty">
      <ol>
        <li>{{ t('encounter.howParty') }}</li>
        <li>{{ t('encounter.howEnemies') }}</li>
        <li>{{ t('encounter.howResult') }}</li>
      </ol>
    </HowItWorks>

    <EncounterParty ref="partySection" v-model="state.data.value" :store="library" :max-level="maxLevel" :drag-kind="dragKind" @dragover="onDragOver($event, 'party')" @drop="onDrop($event, 'party')" />

    <ToolSection
      :title="t('encounter.enemies')"
      :step="2"
      data-testid="enemies-section"
      :data-drop="enemiesDrop ?? undefined"
      :class="enemiesDrop === 'valid' ? 'bg-soft! outline-2 -outline-offset-2 outline-accent outline-dashed' : enemiesDrop === 'refused' ? 'opacity-60 outline-2 -outline-offset-2 outline-danger outline-dashed' : ''"
      @dragover="onDragOver($event, 'enemies')"
      @drop="onDrop($event, 'enemies')"
    >
      <p v-if="enemiesDrop === 'refused'" class="mb-2 text-sm font-medium text-danger" data-testid="drop-refused">{{ t('encounter.dropOnlyParty') }}</p>
      <template #help>
        <span class="ml-auto text-right text-sm text-muted">{{ t('encounter.enemiesHint') }}</span>
        <HelpTip :label="t('encounter.xpSourceTipLabel')" :text="t('encounter.xpSourceTip')" data-testid="xp-source-help" />
      </template>
      <GuideHint>{{ t('encounter.hintEnemies') }}</GuideHint>
      <div class="mb-3 flex flex-wrap items-end gap-2">
        <SearchSelect
          v-if="creatures.length"
          class="min-w-0 flex-[1_1_260px]"
          data-testid="creature-picker"
          :options="pickerOptions"
          :label="t('encounter.addCreature')"
          :placeholder="t('encounter.searchPlaceholder')"
          @select="pickCreature"
        />
        <p v-else class="flex min-h-11 min-w-0 flex-[1_1_260px] items-center gap-2 rounded-lg border border-dashed border-line px-3 py-2 text-sm text-muted" data-testid="picker-empty"><AppIcon name="book-open" :size="18" class="shrink-0" />{{ t('encounter.emptyLibrary') }}</p>
        <button type="button" :class="buttonClass" data-testid="add-custom" :aria-expanded="customOpen" @click="customOpen ? closeCustom() : openCustom()"><AppIcon name="plus" :size="18" class="shrink-0" />{{ t('encounter.customCreature') }}</button>
      </div>

      <form v-if="customOpen" class="mb-3 flex w-full flex-wrap items-end gap-2 rounded-xl border border-dashed border-line bg-raised p-3" data-testid="custom-form" @submit.prevent="submitCustom">
        <div>
          <label for="enc-custom-name" class="block text-sm text-muted">{{ t('encounter.customName') }}</label>
          <input id="enc-custom-name" ref="customNameInput" v-model="customName" type="text" maxlength="60" autocomplete="off" class="min-h-11 w-52 rounded-lg border border-line bg-raised px-3">
        </div>
        <div>
          <label for="enc-custom-mode" class="block text-sm text-muted">{{ t('encounter.source') }}</label>
          <select id="enc-custom-mode" v-model="customMode" class="min-h-11 rounded-lg border border-line bg-raised px-3">
            <option value="cr">{{ t('encounter.byCr') }}</option>
            <option value="xp">{{ t('encounter.byXp') }}</option>
          </select>
        </div>
        <div v-if="customMode === 'cr'">
          <label for="enc-custom-cr" class="block text-sm text-muted">{{ t('encounter.cr') }}</label>
          <select id="enc-custom-cr" v-model="customCr" class="min-h-11 rounded-lg border border-line bg-raised px-3">
            <option v-for="cr in crOptions" :key="cr" :value="cr">{{ cr }}</option>
          </select>
        </div>
        <div v-else>
          <label for="enc-custom-xp" class="block text-sm text-muted">{{ t('encounter.xp') }}</label>
          <input id="enc-custom-xp" type="number" inputmode="numeric" min="0" :value="customXp" :class="numberInputClass" @input="setNumber($event, v => customXp = v, 10_000_000, false)">
        </div>
        <button type="submit" :disabled="!canAddCustom" class="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-accent bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-60" data-testid="custom-submit"><AppIcon name="plus" :size="16" class="shrink-0" />{{ t('encounter.customAdd') }}</button>
        <button type="button" :class="buttonClass" @click="closeCustom">{{ t('encounter.customCancel') }}</button>
      </form>

      <p v-if="!state.data.value.enemies.length" class="mb-2 text-sm text-muted">{{ t('encounter.noEnemies') }}</p>
      <ul class="space-y-2" data-testid="enemies">
        <template v-for="view in rowViews" :key="view.index">
          <li v-if="view.kind === 'manual'" class="flex flex-wrap items-end gap-2" data-testid="enemy-legacy">
            <div>
              <label :for="`enc-mode-${view.index}`" class="block text-sm text-muted">{{ t('encounter.source') }}</label>
              <select :id="`enc-mode-${view.index}`" v-model="view.row.mode" class="min-h-11 rounded-lg border border-line bg-raised px-3">
                <option value="cr">{{ t('encounter.byCr') }}</option>
                <option value="xp">{{ t('encounter.byXp') }}</option>
              </select>
            </div>
            <div v-if="view.row.mode === 'cr'">
              <label :for="`enc-cr-${view.index}`" class="block text-sm text-muted">{{ t('encounter.cr') }}</label>
              <select :id="`enc-cr-${view.index}`" v-model="view.row.cr" class="min-h-11 rounded-lg border border-line bg-raised px-3">
                <option v-for="cr in crOptions" :key="cr" :value="cr">{{ cr }}</option>
              </select>
            </div>
            <div v-else>
              <label :for="`enc-xp-${view.index}`" class="block text-sm text-muted">{{ t('encounter.xp') }}</label>
              <input :id="`enc-xp-${view.index}`" type="number" inputmode="numeric" min="0" :value="view.row.xp" :class="numberInputClass" @input="setNumber($event, v => view.row.xp = v, 10_000_000, false)">
            </div>
            <div>
              <label :for="`enc-ecount-${view.index}`" class="block text-sm text-muted">{{ t('encounter.count') }}</label>
              <input :id="`enc-ecount-${view.index}`" type="number" inputmode="numeric" min="0" :value="view.row.count" :class="numberInputClass" @input="setNumber($event, v => view.row.count = v)">
            </div>
            <button type="button" :class="buttonClass" @click="removeEnemy(view.index)"><AppIcon name="x" :size="16" class="shrink-0" />
              {{ t('encounter.remove') }}<span class="sr-only">{{ ` ${t('encounter.enemyGroup', { n: view.index + 1 })}` }}</span>
            </button>
          </li>
          <li v-else class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-raised py-2 pr-2 pl-3" data-testid="enemy-row" :data-kind="view.kind">
            <div class="flex min-w-0 basis-[calc(100%-60px)] items-center gap-3 sm:flex-1 sm:basis-40">
              <span class="flex size-9 flex-none items-center justify-center rounded-lg bg-soft text-accent-ink" data-testid="row-icon" :data-icon="view.kind === 'linked' ? 'book-open' : 'pencil'"><AppIcon :name="view.kind === 'linked' ? 'book-open' : 'pencil'" :size="18" /></span>
              <div class="min-w-0">
                <div class="font-semibold [overflow-wrap:anywhere]" data-testid="row-name">{{ view.name }}</div>
                <div class="text-sm text-muted" data-testid="row-meta">{{ view.meta }}</div>
              </div>
            </div>
            <button v-if="view.kind === 'custom' && !libraryFull" type="button" :class="[buttonClass, 'order-4 w-full sm:order-none sm:w-auto']" data-testid="save-to-library" @click="saveToLibrary($event, view.row, view.index)"><AppIcon name="book-open" :size="16" class="shrink-0" />
              {{ t('encounter.saveToLibrary') }}<span class="sr-only">{{ ` ${view.name}` }}</span>
            </button>
            <div role="group" :aria-label="t('encounter.numberOf', { name: view.name })" class="order-3 inline-flex items-center rounded-lg border border-line bg-bg sm:order-none">
              <button type="button" class="flex size-11 items-center justify-center rounded-lg hover:bg-panel" data-testid="dec" :aria-label="t(view.row.count <= 1 ? 'encounter.removeNamed' : 'encounter.fewer', { name: view.name })" @click="stepDown(view.index)"><AppIcon name="minus" :size="18" /></button>
              <span class="min-w-8 text-center font-semibold tabular-nums" aria-live="polite" data-testid="count">{{ view.row.count }}</span>
              <button type="button" class="flex size-11 items-center justify-center rounded-lg hover:bg-panel" data-testid="inc" :aria-label="t('encounter.more', { name: view.name })" @click="stepUp(view.index)"><AppIcon name="plus" :size="18" /></button>
            </div>
            <button type="button" class="order-2 flex size-11 items-center justify-center rounded-lg text-muted hover:bg-panel sm:order-none" data-testid="remove" :aria-label="t('encounter.removeNamed', { name: view.name })" @click="removeEnemy(view.index)"><AppIcon name="x" :size="18" /></button>
          </li>
        </template>
      </ul>
      <div aria-live="polite">
        <p v-if="saveNotice" class="mt-2 flex items-start gap-2 text-sm [overflow-wrap:anywhere]" :class="{ 'text-danger': !saveNotice.ok }" data-testid="save-notice">
          <AppIcon :name="saveNotice.ok ? 'circle-check' : 'circle-alert'" :size="16" class="mt-0.5 shrink-0" />{{ saveNotice.text }}
        </p>
      </div>
      <button type="button" :class="[buttonClass, 'mt-2']" data-testid="add-enemy" @click="addEnemy"><AppIcon name="plus" :size="18" class="shrink-0" />{{ t('encounter.addEnemy') }}</button>
    </ToolSection>
  </ToolPage>
</template>
