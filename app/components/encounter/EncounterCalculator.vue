<script setup lang="ts">
import { evaluateEncounter, type EncounterRules } from '~~/core/encounter'
import type { SystemSummary } from '~/utils/systems'
import type { IconName } from '~/utils/icons'
import LibraryPanel from './library/LibraryPanel.vue'
import { addCreature, addCustom, decrement, defaultEncounterState, encounterStateSchema, increment, newEnemy, type EnemyRow } from './encounterState'

// The minimum the calculator needs from a bestiary creature
export interface BestiaryCreature {
  id: string
  name: { en: string, es: string }
  cr: string
  type: string
}

const props = withDefaults(defineProps<{
  systemId: string
  rules: EncounterRules
  systems: readonly SystemSummary[]
  // Creatures of the system's bestiary; empty if the system has no bestiary
  creatures?: readonly BestiaryCreature[]
}>(), { creatures: () => [] })
const emit = defineEmits<{ 'update:systemId': [id: string] }>()

const { t, n, locale } = useI18n()
const state = useToolState('encounter', props.systemId, {
  defaults: defaultEncounterState,
  schema: encounterStateSchema,
  label: t('encounter.stateLabel'),
})

// The only instance of the screen: whatever needs the library gets this one
const library = useEncounterLibrary(props.systemId)

const result = computed(() => evaluateEncounter(
  props.rules,
  state.data.value.party,
  state.data.value.enemies.map(row => row.mode === 'xp' ? { xp: row.xp, count: row.count } : { cr: row.cr, count: row.count }),
))
const labels = computed(() => Object.fromEntries(props.rules.difficulties.map(item => [item.id, (locale.value === 'es' ? item.label.es : undefined) ?? item.label.en])))
// Numeric order of CRs: 0, 1/8, 1/4, 1/2, 1, 2...
const crOptions = computed(() => Object.keys(props.rules.xpByCr).sort((a, b) => crValue(a) - crValue(b)))
function crValue(cr: string): number {
  const [top, bottom] = cr.split('/')
  return bottom ? Number(top) / Number(bottom) : Number(top)
}
const maxLevel = computed(() => Math.max(...Object.keys(props.rules.model === 'xp-thresholds-multiplier' ? props.rules.thresholdsByLevel : props.rules.budgetByLevel).map(Number)))

const hasBestiary = computed(() => props.creatures.length > 0)
const creatureName = (creature: BestiaryCreature) => (locale.value === 'es' ? creature.name.es : undefined) ?? creature.name.en
const creaturesById = computed(() => new Map(props.creatures.map(creature => [creature.id, creature])))
const xpOf = (row: EnemyRow) => (row.mode === 'xp' ? row.xp : props.rules.xpByCr[row.cr] ?? 0)

const pickerOptions = computed(() => props.creatures.map(creature => ({
  id: creature.id,
  label: creatureName(creature),
  detail: t('encounter.rowCr', { cr: creature.cr, xp: n(props.rules.xpByCr[creature.cr] ?? 0) }),
  icon: `creature-${creature.type}` as IconName,
})))

// Each row is shown in one of three ways: from the bestiary, custom (named) or manual (old CR/XP rows)
interface RowView { row: EnemyRow, index: number, kind: 'bestiary' | 'custom' | 'manual', icon: IconName, name: string, meta: string }
const rowViews = computed<RowView[]>(() => state.data.value.enemies.map((row, index) => {
  const xp = n(xpOf(row))
  const creature = row.creatureId === undefined ? undefined : creaturesById.value.get(row.creatureId)
  if (creature) return { row, index, kind: 'bestiary', icon: `creature-${creature.type}` as IconName, name: creatureName(creature), meta: t('encounter.rowCr', { cr: row.cr, xp }) }
  if (row.name !== undefined || row.creatureId !== undefined) {
    // Custom row, or a bestiary row whose bestiary is not available (the id is kept as the name)
    const custom = row.creatureId === undefined
    return {
      row, index, kind: 'custom', icon: custom ? 'pencil' : 'hash', name: row.name ?? row.creatureId ?? '',
      meta: row.mode === 'cr' ? t(custom ? 'encounter.rowCustomCr' : 'encounter.rowCr', { cr: row.cr, xp }) : t('encounter.rowCustomXp', { xp }),
    }
  }
  return { row, index, kind: 'manual', icon: 'hash', name: row.mode === 'cr' ? t('encounter.manualCr', { cr: row.cr }) : t('encounter.manualXp', { xp }), meta: t('encounter.rowManual', { xp }) }
}))
// Without a bestiary, manual rows are still editable with the old fields
const isLegacyEditable = (view: RowView) => view.kind === 'manual' && !hasBestiary.value

function pickCreature(id: string) {
  const creature = creaturesById.value.get(id)
  if (creature) state.data.value = addCreature(state.data.value, creature)
}
const stepUp = (index: number) => { state.data.value = increment(state.data.value, index) }
const stepDown = (index: number) => { state.data.value = decrement(state.data.value, index) }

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

const addParty = () => state.data.value.party.push({ level: 1, count: 1 })
const addEnemy = () => state.data.value.enemies.push(newEnemy())
const removeParty = (index: number) => state.data.value.party.splice(index, 1)
const removeEnemy = (index: number) => state.data.value.enemies.splice(index, 1)

// v-model.number leaves '' when the field is cleared: normalized to 0 so the schema does not break
// The limits are those of the saved schema (integer level 1-30 and count 0-99, XP 0-10,000,000) so that what is typed can be reloaded and exported
function setNumber(event: Event, apply: (value: number) => void, max = 99, integer = true) {
  const value = Number((event.target as HTMLInputElement).value)
  const clean = Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0
  apply(integer ? Math.trunc(clean) : clean)
}

const inputClass = 'min-h-11 w-24 rounded-lg border border-line bg-raised px-3'
const buttonClass = 'flex gap-2 min-h-11 items-center justify-center rounded-lg border border-line bg-raised px-4 text-sm font-medium hover:bg-panel'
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

    <section aria-labelledby="enc-party-title">
      <h2 id="enc-party-title" class="mb-2 font-semibold flex items-center gap-2"><AppIcon name="both" :size="18" class="shrink-0 text-accent-ink" />{{ t('encounter.party') }}</h2>
      <ul class="space-y-2" data-testid="party">
        <li v-for="(group, index) in state.data.value.party" :key="index" class="flex flex-wrap items-end gap-2">
          <div>
            <label :for="`enc-level-${index}`" class="block text-sm text-muted">{{ t('encounter.level') }}</label>
            <input :id="`enc-level-${index}`" type="number" inputmode="numeric" min="1" :max="maxLevel" :value="group.level" :class="inputClass" @input="setNumber($event, v => group.level = Math.max(1, v), 30)">
          </div>
          <div>
            <label :for="`enc-pcount-${index}`" class="block text-sm text-muted">{{ t('encounter.characters') }}</label>
            <input :id="`enc-pcount-${index}`" type="number" inputmode="numeric" min="0" :value="group.count" :class="inputClass" @input="setNumber($event, v => group.count = v)">
          </div>
          <button type="button" :class="buttonClass" @click="removeParty(index)"><AppIcon name="x" :size="16" class="shrink-0" />
            {{ t('encounter.remove') }}<span class="sr-only">{{ ` ${t('encounter.partyGroup', { n: index + 1 })}` }}</span>
          </button>
        </li>
      </ul>
      <button type="button" :class="[buttonClass, 'mt-2']" data-testid="add-party" @click="addParty"><AppIcon name="plus" :size="18" class="shrink-0" />{{ t('encounter.addParty') }}</button>
    </section>

    <section class="mt-6" aria-labelledby="enc-enemies-title">
      <h2 id="enc-enemies-title" class="mb-2 font-semibold flex items-center gap-2"><AppIcon name="encounter" :size="18" class="shrink-0 text-accent-ink" />{{ t('encounter.enemies') }}</h2>
      <div class="mb-3 flex flex-wrap items-end gap-2">
        <SearchSelect
          v-if="hasBestiary"
          class="min-w-0 flex-[1_1_260px]"
          data-testid="creature-picker"
          :options="pickerOptions"
          :label="t('encounter.addCreature')"
          :placeholder="t('encounter.searchPlaceholder')"
          @select="pickCreature"
        />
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
          <input id="enc-custom-xp" type="number" inputmode="numeric" min="0" :value="customXp" :class="inputClass" @input="setNumber($event, v => customXp = v, 10_000_000, false)">
        </div>
        <button type="submit" :disabled="!canAddCustom" class="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-accent bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-60" data-testid="custom-submit"><AppIcon name="plus" :size="16" class="shrink-0" />{{ t('encounter.customAdd') }}</button>
        <button type="button" :class="buttonClass" @click="closeCustom">{{ t('encounter.customCancel') }}</button>
      </form>

      <p v-if="!state.data.value.enemies.length" class="mb-2 text-sm text-muted">{{ t('encounter.noEnemies') }}</p>
      <ul class="space-y-2" data-testid="enemies">
        <template v-for="view in rowViews" :key="view.index">
          <li v-if="isLegacyEditable(view)" class="flex flex-wrap items-end gap-2" data-testid="enemy-legacy">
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
              <input :id="`enc-xp-${view.index}`" type="number" inputmode="numeric" min="0" :value="view.row.xp" :class="inputClass" @input="setNumber($event, v => view.row.xp = v, 10_000_000, false)">
            </div>
            <div>
              <label :for="`enc-ecount-${view.index}`" class="block text-sm text-muted">{{ t('encounter.count') }}</label>
              <input :id="`enc-ecount-${view.index}`" type="number" inputmode="numeric" min="0" :value="view.row.count" :class="inputClass" @input="setNumber($event, v => view.row.count = v)">
            </div>
            <button type="button" :class="buttonClass" @click="removeEnemy(view.index)"><AppIcon name="x" :size="16" class="shrink-0" />
              {{ t('encounter.remove') }}<span class="sr-only">{{ ` ${t('encounter.enemyGroup', { n: view.index + 1 })}` }}</span>
            </button>
          </li>
          <li v-else class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-raised py-2 pr-2 pl-3" data-testid="enemy-row" :data-kind="view.kind">
            <div class="flex min-w-0 basis-[calc(100%-60px)] items-center gap-3 sm:flex-1 sm:basis-40">
              <span class="flex size-9 flex-none items-center justify-center rounded-lg bg-soft text-accent-ink" data-testid="row-icon"><AppIcon :name="view.icon" :size="18" /></span>
              <div class="min-w-0">
                <div class="font-semibold [overflow-wrap:anywhere]" data-testid="row-name">{{ view.name }}</div>
                <div class="text-sm text-muted" data-testid="row-meta">{{ view.meta }}</div>
              </div>
            </div>
            <div role="group" :aria-label="t('encounter.numberOf', { name: view.name })" class="order-3 inline-flex items-center rounded-lg border border-line bg-bg sm:order-none">
              <button type="button" class="flex size-11 items-center justify-center rounded-lg hover:bg-panel" data-testid="dec" :aria-label="t(view.row.count <= 1 ? 'encounter.removeNamed' : 'encounter.fewer', { name: view.name })" @click="stepDown(view.index)"><AppIcon name="minus" :size="18" /></button>
              <span class="min-w-8 text-center font-semibold tabular-nums" aria-live="polite" data-testid="count">{{ view.row.count }}</span>
              <button type="button" class="flex size-11 items-center justify-center rounded-lg hover:bg-panel" data-testid="inc" :aria-label="t('encounter.more', { name: view.name })" @click="stepUp(view.index)"><AppIcon name="plus" :size="18" /></button>
            </div>
            <button type="button" class="order-2 flex size-11 items-center justify-center rounded-lg text-muted hover:bg-panel sm:order-none" data-testid="remove" :aria-label="t('encounter.removeNamed', { name: view.name })" @click="removeEnemy(view.index)"><AppIcon name="x" :size="18" /></button>
          </li>
        </template>
      </ul>
      <button v-if="!hasBestiary" type="button" :class="[buttonClass, 'mt-2']" data-testid="add-enemy" @click="addEnemy"><AppIcon name="plus" :size="18" class="shrink-0" />{{ t('encounter.addEnemy') }}</button>
    </section>

    <LibraryPanel :key="systemId" class="mt-6 border-t border-line pt-4" :store="library" :cr-options="crOptions" :xp-by-cr="rules.xpByCr" />
  </ToolPage>
</template>
