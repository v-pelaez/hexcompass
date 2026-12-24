<script setup lang="ts">
import { addCondition, applyDamage, applyHeal, removeCondition, type Combatant } from '~~/core/initiative'
import { conditionSet, parseInteger } from './initiativeState'

const props = defineProps<{
  combatant: Combatant
  active: boolean
  // The list shows each help tip once, on the row it picks
  hpHelp?: boolean
  roundsHelp?: boolean
}>()
const emit = defineEmits<{ update: [combatant: Combatant], remove: [], initiative: [value: number] }>()
const { t, locale } = useI18n()

const lang = computed(() => (locale.value === 'es' ? 'es' : 'en'))
const amount = ref('')
const picked = ref('')
const custom = ref('')
const rounds = ref('')
const uid = useId()

const amountValue = computed(() => {
  const value = parseInteger(amount.value)
  return value !== undefined && value >= 0 ? value : undefined
})
const roundsValue = computed(() => {
  const value = parseInteger(rounds.value)
  return value !== undefined && value > 0 ? value : undefined
})

const conditionName = (ref: string, isCustom: boolean) => {
  if (isCustom) return ref
  const found = conditionSet.conditions.find(item => item.id === ref)
  return found?.names[lang.value] ?? found?.names.en ?? ref
}
const label = (ref: string, isCustom: boolean, remaining?: number) =>
  remaining === undefined ? conditionName(ref, isCustom) : t('initiative.chip', { name: conditionName(ref, isCustom), rounds: remaining })

function damage() {
  if (amountValue.value === undefined) return
  emit('update', applyDamage(props.combatant, amountValue.value))
  amount.value = ''
}
function heal() {
  if (amountValue.value === undefined) return
  emit('update', applyHeal(props.combatant, amountValue.value))
  amount.value = ''
}
function add() {
  const text = custom.value.trim()
  const ref = text || picked.value
  if (!ref) return
  emit('update', addCondition(props.combatant, { ref, custom: text !== '', ...(roundsValue.value !== undefined ? { rounds: roundsValue.value } : {}) }))
  picked.value = ''
  custom.value = ''
  rounds.value = ''
}
function setInitiative(event: Event) {
  const value = parseInteger((event.target as HTMLInputElement).value)
  if (value !== undefined) emit('initiative', value)
}

const inputClass = 'min-h-11 rounded-lg border border-line bg-raised px-3'
const buttonClass = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-raised px-3'
</script>

<template>
  <li
    class="space-y-2 rounded-lg border p-3 motion-safe:transition-[background-color,border-color,box-shadow] motion-safe:duration-200"
    :class="active ? 'border-accent bg-raised ring-1 ring-accent shadow-[inset_4px_0_0_0_var(--accent)]' : 'border-line'"
    :aria-current="active ? 'true' : undefined"
    :data-testid="`combatant-${combatant.id}`"
    :data-active="active ? 'true' : 'false'"
  >
    <div class="flex flex-wrap items-center gap-3">
      <span class="font-semibold" data-testid="combatant-name">{{ combatant.name }}</span>
      <span class="text-sm text-muted">{{ t(`initiative.kind.${combatant.kind}`) }}</span>
      <span v-if="active" class="text-sm font-semibold text-accent-ink" data-testid="active-badge">{{ t('initiative.currentTurn') }}</span>
      <label class="ml-auto flex items-center gap-2 text-sm text-muted">
        {{ t('initiative.initiative') }}
        <input
          type="text"
          inputmode="numeric"
          :value="combatant.initiative"
          :class="`${inputClass} w-20`"
          :data-testid="`initiative-${combatant.id}`"
          @change="setInitiative"
        >
      </label>
      <button type="button" :class="buttonClass" :data-testid="`remove-${combatant.id}`" @click="emit('remove')"><AppIcon name="x" :size="16" class="shrink-0" />
        {{ t('initiative.remove') }}<span class="sr-only"> {{ combatant.name }}</span>
      </button>
    </div>

    <div v-if="combatant.hp !== undefined" class="flex flex-wrap items-center gap-2">
      <p class="min-w-24" data-testid="hp">
        {{ t('initiative.hp') }}:
        <span class="font-semibold">{{ combatant.hp }}<template v-if="combatant.maxHp !== undefined"> / {{ combatant.maxHp }}</template></span>
      </p>
      <label :for="`${uid}-amount`" class="sr-only">{{ t('initiative.amount') }}</label>
      <input
        :id="`${uid}-amount`"
        v-model="amount"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        :class="`${inputClass} w-24`"
        :data-testid="`amount-${combatant.id}`"
      >
      <button type="button" :class="buttonClass" :disabled="amountValue === undefined" :data-testid="`damage-${combatant.id}`" @click="damage">{{ t('initiative.damage') }}</button>
      <button type="button" :class="buttonClass" :disabled="amountValue === undefined" :data-testid="`heal-${combatant.id}`" @click="heal">{{ t('initiative.heal') }}</button>
      <HelpTip v-if="hpHelp" :label="t('initiative.hpTipLabel')" :text="t('initiative.hpTip')" data-testid="hp-help" />
    </div>

    <ul v-if="combatant.conditions.length" class="flex flex-wrap gap-2" :aria-label="t('initiative.conditions')">
      <li v-for="item in combatant.conditions" :key="`${item.custom}:${item.ref}`" class="flex items-center gap-1 rounded-lg border border-line bg-raised px-2" data-testid="chip">
        <span>{{ label(item.ref, item.custom, item.rounds) }}</span>
        <button
          type="button"
          class="min-h-11 min-w-11"
          :aria-label="t('initiative.removeCondition', { name: conditionName(item.ref, item.custom) })"
          @click="emit('update', removeCondition(combatant, item.ref, item.custom))"
        >
          <AppIcon name="x" :size="16" />
        </button>
      </li>
    </ul>

    <div class="flex flex-wrap items-end gap-2">
      <div>
        <label :for="`${uid}-cond`" class="block text-sm text-muted">{{ t('initiative.condition') }}</label>
        <select :id="`${uid}-cond`" v-model="picked" :class="inputClass" :data-testid="`condition-${combatant.id}`">
          <option value="">{{ t('initiative.chooseCondition') }}</option>
          <option v-for="item in conditionSet.conditions" :key="item.id" :value="item.id">{{ item.names[lang] ?? item.names.en }}</option>
        </select>
      </div>
      <div>
        <label :for="`${uid}-custom`" class="block text-sm text-muted">{{ t('initiative.customCondition') }}</label>
        <input :id="`${uid}-custom`" v-model="custom" type="text" autocomplete="off" :class="inputClass" :data-testid="`custom-${combatant.id}`">
      </div>
      <div>
        <div class="flex items-center gap-1">
          <label :for="`${uid}-rounds`" class="block text-sm text-muted">{{ t('initiative.rounds') }}</label>
          <HelpTip v-if="roundsHelp" :label="t('initiative.roundsTipLabel')" :text="t('initiative.roundsTip')" data-testid="rounds-help" />
        </div>
        <input :id="`${uid}-rounds`" v-model="rounds" type="text" inputmode="numeric" autocomplete="off" :class="`${inputClass} w-20`" :data-testid="`rounds-${combatant.id}`">
      </div>
      <button type="button" :class="buttonClass" :data-testid="`add-condition-${combatant.id}`" @click="add"><AppIcon name="plus" :size="16" class="shrink-0" />{{ t('initiative.addCondition') }}</button>
    </div>
  </li>
</template>
