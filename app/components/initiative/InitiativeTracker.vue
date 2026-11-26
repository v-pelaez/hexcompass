<script setup lang="ts">
import {
  addCombatant, editCombatant, nextTurn, removeCombatant, sortOrder, type Combatant, type CombatantKind, type Encounter,
} from '~~/core/initiative'
import { defaultInitiativeState, initiativeStateSchema, parseInteger, type InitiativeState } from './initiativeState'

const { t } = useI18n()
const state = useToolState('initiativeConditions', undefined, {
  defaults: defaultInitiativeState,
  schema: initiativeStateSchema,
  label: t('initiative.stateLabel'),
})
const data = state.data

const name = ref('')
const initiative = ref('')
const hp = ref('')
const kind = ref<CombatantKind>('npc')

const ordered = computed(() => sortOrder(data.value.combatants))
const initiativeValue = computed(() => parseInteger(initiative.value))
const hpValue = computed(() => {
  const value = parseInteger(hp.value)
  return value !== undefined && value >= 0 ? value : undefined
})
const hpError = computed(() => hp.value.trim() !== '' && hpValue.value === undefined)
const initiativeError = computed(() => initiative.value.trim() !== '' && initiativeValue.value === undefined)

function apply(next: Encounter) {
  data.value = { ...next, nextId: data.value.nextId }
}

function add() {
  if (name.value.trim() === '' || initiativeValue.value === undefined || hpError.value) return
  const combatant: Combatant = {
    id: `c${data.value.nextId}`,
    name: name.value.trim(),
    initiative: initiativeValue.value,
    kind: kind.value,
    conditions: [],
    ...(hpValue.value !== undefined ? { hp: hpValue.value, maxHp: hpValue.value } : {}),
  }
  data.value = { ...addCombatant(data.value, combatant), nextId: data.value.nextId + 1 } as InitiativeState
  name.value = ''
  initiative.value = ''
  hp.value = ''
}

function update(combatant: Combatant) {
  apply(editCombatant(data.value, combatant.id, combatant))
}

const inputClass = 'min-h-11 w-full rounded-lg border border-line bg-raised px-3'
const buttonClass = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-raised px-4'
</script>

<template>
  <ToolPage
    :title="t('tools.initiativeConditions.name')"
    :lead="t('tools.initiativeConditions.description')"
    audience-key="nav.gms"
    tool-id="initiativeConditions"
    :import-error="state.importError.value"
    :reset-label="t('initiative.stateLabel')"
    @export="state.exportJson"
    @import="state.importJson"
    @reset="state.reset"
    @dismiss-import-error="state.dismissImportError"
  >
    <template #result>
      <div aria-live="polite" class="space-y-3" data-testid="result-card">
        <p class="text-lg font-semibold" data-testid="round">{{ t('initiative.round', { n: data.round }) }}</p>
        <p class="text-muted" data-testid="current">
          {{ ordered.find(item => item.id === data.activeId)?.name ?? t('initiative.notStarted') }}
        </p>
        <button type="button" :class="buttonClass" :disabled="ordered.length === 0" data-testid="next-turn" @click="apply(nextTurn(data))"><AppIcon name="arrow-right" :size="18" class="shrink-0" />
          {{ t('initiative.nextTurn') }}
        </button>
      </div>
    </template>

    <form class="space-y-4" novalidate @submit.prevent="add">
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label for="init-name" class="block text-sm text-muted">{{ t('initiative.name') }}</label>
          <input id="init-name" v-model="name" type="text" autocomplete="off" :class="inputClass" data-testid="name">
        </div>
        <div>
          <label for="init-value" class="block text-sm text-muted">{{ t('initiative.initiative') }}</label>
          <input
            id="init-value"
            v-model="initiative"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            :aria-invalid="initiativeError ? 'true' : undefined"
            :aria-describedby="initiativeError ? 'init-value-error' : undefined"
            :class="inputClass"
            data-testid="initiative"
          >
          <p v-if="initiativeError" id="init-value-error" role="alert" class="text-sm text-danger flex items-start gap-1.5"><AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ t('initiative.errors.initiative') }}</p>
        </div>
        <div>
          <label for="init-hp" class="block text-sm text-muted">{{ t('initiative.maxHp') }}</label>
          <input
            id="init-hp"
            v-model="hp"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            :aria-invalid="hpError ? 'true' : undefined"
            :aria-describedby="hpError ? 'init-hp-error' : undefined"
            :class="inputClass"
            data-testid="hp-input"
          >
          <p v-if="hpError" id="init-hp-error" role="alert" class="text-sm text-danger flex items-start gap-1.5"><AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ t('initiative.errors.hp') }}</p>
        </div>
        <div>
          <label for="init-kind" class="block text-sm text-muted">{{ t('initiative.type') }}</label>
          <select id="init-kind" v-model="kind" :class="inputClass" data-testid="kind">
            <option value="pc">{{ t('initiative.kind.pc') }}</option>
            <option value="npc">{{ t('initiative.kind.npc') }}</option>
          </select>
        </div>
      </div>
      <button type="submit" :class="buttonClass" data-testid="add"><AppIcon name="plus" :size="18" class="shrink-0" />{{ t('initiative.add') }}</button>
    </form>

    <p v-if="ordered.length === 0" class="mt-6 text-muted" data-testid="empty">{{ t('initiative.empty') }}</p>
    <ol v-else class="mt-6 space-y-3" :aria-label="t('initiative.order')" data-testid="order">
      <InitiativeRow
        v-for="combatant in ordered"
        :key="combatant.id"
        :combatant="combatant"
        :active="combatant.id === data.activeId"
        @update="update"
        @initiative="value => apply(editCombatant(data, combatant.id, { initiative: value }))"
        @remove="apply(removeCombatant(data, combatant.id))"
      />
    </ol>
  </ToolPage>
</template>
