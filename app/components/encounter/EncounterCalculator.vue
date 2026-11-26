<script setup lang="ts">
import { evaluateEncounter, type EncounterRules } from '~~/core/encounter'
import type { SystemSummary } from '~/utils/systems'
import { defaultEncounterState, encounterStateSchema, newEnemy } from './encounterState'

const props = defineProps<{
  systemId: string
  rules: EncounterRules
  systems: readonly SystemSummary[]
}>()
const emit = defineEmits<{ 'update:systemId': [id: string] }>()

const { t, locale } = useI18n()
const state = useToolState('encounter', props.systemId, {
  defaults: defaultEncounterState,
  schema: encounterStateSchema,
  label: t('encounter.stateLabel'),
})

const result = computed(() => evaluateEncounter(
  props.rules,
  state.data.value.party,
  state.data.value.enemies.map(row => row.mode === 'xp' ? { xp: row.xp, count: row.count } : { cr: row.cr, count: row.count }),
))
const labels = computed(() => Object.fromEntries(props.rules.difficulties.map(item => [item.id, (locale.value === 'es' ? item.label.es : undefined) ?? item.label.en])))
// Orden numérico de los CR: 0, 1/8, 1/4, 1/2, 1, 2...
const crOptions = computed(() => Object.keys(props.rules.xpByCr).sort((a, b) => crValue(a) - crValue(b)))
function crValue(cr: string): number {
  const [top, bottom] = cr.split('/')
  return bottom ? Number(top) / Number(bottom) : Number(top)
}
const maxLevel = computed(() => Math.max(...Object.keys(props.rules.model === 'xp-thresholds-multiplier' ? props.rules.thresholdsByLevel : props.rules.budgetByLevel).map(Number)))

const addParty = () => state.data.value.party.push({ level: 1, count: 1 })
const addEnemy = () => state.data.value.enemies.push(newEnemy())
const removeParty = (index: number) => state.data.value.party.splice(index, 1)
const removeEnemy = (index: number) => state.data.value.enemies.splice(index, 1)

// v-model.number deja '' al vaciar el campo: se normaliza a 0 para no romper el esquema
// Los límites son los del esquema guardado (nivel 1-30 y número 0-99 enteros, XP 0-10 000 000) para que lo escrito se pueda recargar y exportar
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
      <p v-if="!state.data.value.enemies.length" class="mb-2 text-sm text-muted">{{ t('encounter.noEnemies') }}</p>
      <ul class="space-y-2" data-testid="enemies">
        <li v-for="(enemy, index) in state.data.value.enemies" :key="index" class="flex flex-wrap items-end gap-2">
          <div>
            <label :for="`enc-mode-${index}`" class="block text-sm text-muted">{{ t('encounter.source') }}</label>
            <select :id="`enc-mode-${index}`" v-model="enemy.mode" class="min-h-11 rounded-lg border border-line bg-raised px-3">
              <option value="cr">{{ t('encounter.byCr') }}</option>
              <option value="xp">{{ t('encounter.byXp') }}</option>
            </select>
          </div>
          <div v-if="enemy.mode === 'cr'">
            <label :for="`enc-cr-${index}`" class="block text-sm text-muted">{{ t('encounter.cr') }}</label>
            <select :id="`enc-cr-${index}`" v-model="enemy.cr" class="min-h-11 rounded-lg border border-line bg-raised px-3">
              <option v-for="cr in crOptions" :key="cr" :value="cr">{{ cr }}</option>
            </select>
          </div>
          <div v-else>
            <label :for="`enc-xp-${index}`" class="block text-sm text-muted">{{ t('encounter.xp') }}</label>
            <input :id="`enc-xp-${index}`" type="number" inputmode="numeric" min="0" :value="enemy.xp" :class="inputClass" @input="setNumber($event, v => enemy.xp = v, 10_000_000, false)">
          </div>
          <div>
            <label :for="`enc-ecount-${index}`" class="block text-sm text-muted">{{ t('encounter.count') }}</label>
            <input :id="`enc-ecount-${index}`" type="number" inputmode="numeric" min="0" :value="enemy.count" :class="inputClass" @input="setNumber($event, v => enemy.count = v)">
          </div>
          <button type="button" :class="buttonClass" @click="removeEnemy(index)"><AppIcon name="x" :size="16" class="shrink-0" />
            {{ t('encounter.remove') }}<span class="sr-only">{{ ` ${t('encounter.enemyGroup', { n: index + 1 })}` }}</span>
          </button>
        </li>
      </ul>
      <button type="button" :class="[buttonClass, 'mt-2']" data-testid="add-enemy" @click="addEnemy"><AppIcon name="plus" :size="18" class="shrink-0" />{{ t('encounter.addEnemy') }}</button>
    </section>
  </ToolPage>
</template>
