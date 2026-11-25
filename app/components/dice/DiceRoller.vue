<script setup lang="ts">
import { formatNotation, parseNotation, roll, type DiceError } from '~~/core/dice'
import { defaultDiceState, diceStateSchema, HISTORY_LIMIT, type HistoryEntry } from './diceState'

const { t } = useI18n()
const state = useToolState('diceRoller', undefined, {
  defaults: defaultDiceState,
  schema: diceStateSchema,
  label: t('dice.stateLabel'),
})

const input = ref('')
const error = ref<DiceError | null>(null)
const quickDice = [4, 6, 8, 10, 12, 20] as const

const latest = computed<HistoryEntry | undefined>(() => state.data.value.history[0] as HistoryEntry | undefined)
const errorMessage = computed(() => error.value
  ? t(`dice.errors.${error.value.code}`, { ...error.value.params, position: error.value.position + 1 })
  : '')

// Tira una notación y la guarda arriba del historial; devuelve false si no es válida
function rollText(text: string, fromInput: boolean): boolean {
  const parsed = parseNotation(text)
  if (!parsed.ok) {
    if (fromInput) error.value = parsed.error
    return false
  }
  error.value = null
  const result = roll(parsed.notation, Math.random)
  const entry = { notation: formatNotation(parsed.notation), ...result }
  state.data.value.history = [entry, ...state.data.value.history].slice(0, HISTORY_LIMIT)
  return true
}

const submit = () => { rollText(input.value, true) }
const quick = (text: string) => {
  input.value = text
  rollText(text, true)
}

const buttonClass = 'flex min-h-11 items-center justify-center rounded-lg border border-line bg-raised px-4 text-sm font-medium hover:bg-panel'

defineExpose({ input, rollText })
</script>

<template>
  <ToolPage
    :title="t('tools.diceRoller.name')"
    :lead="t('tools.diceRoller.description')"
    audience-key="nav.players"
    :import-error="state.importError.value"
    :reset-label="t('dice.stateLabel')"
    @export="state.exportJson"
    @import="state.importJson"
    @reset="state.reset"
    @dismiss-import-error="state.dismissImportError"
  >
    <template #result>
      <div aria-live="polite" data-testid="result-card">
        <DiceResult v-if="latest" :entry="latest" />
        <p v-else class="text-muted">{{ t('dice.empty') }}</p>
      </div>
    </template>

    <form class="space-y-2" novalidate @submit.prevent="submit">
      <label for="dice-notation" class="block text-sm text-muted">{{ t('dice.notation') }}</label>
      <div class="flex flex-wrap gap-2">
        <input
          id="dice-notation"
          v-model="input"
          type="text"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          :placeholder="t('dice.placeholder')"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? 'dice-error' : 'dice-help'"
          class="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-raised px-3"
          data-testid="notation"
        >
        <button type="submit" class="flex min-h-11 items-center rounded-lg bg-accent px-5 font-medium text-bg" data-testid="roll">{{ t('dice.roll') }}</button>
      </div>
      <p v-if="error" id="dice-error" role="alert" class="text-sm text-danger" data-testid="error">{{ errorMessage }}</p>
      <p v-else id="dice-help" class="text-sm text-muted">{{ t('dice.help', { maxDice: 100, maxSides: 1000 }) }}</p>
    </form>

    <div class="mt-6">
      <h2 class="mb-2 font-semibold">{{ t('dice.quick') }}</h2>
      <div class="flex flex-wrap gap-2" role="group" :aria-label="t('dice.quick')">
        <button v-for="sides in quickDice" :key="sides" type="button" :class="buttonClass" :data-testid="`quick-d${sides}`" @click="quick(`1d${sides}`)">{{ `d${sides}` }}</button>
        <button type="button" :class="buttonClass" data-testid="quick-d100" @click="quick('1d100')">{{ `d${100}` }}</button>
        <button type="button" :class="buttonClass" data-testid="advantage" @click="quick('2d20kh1')">{{ t('dice.advantage') }}</button>
        <button type="button" :class="buttonClass" data-testid="disadvantage" @click="quick('2d20kl1')">{{ t('dice.disadvantage') }}</button>
      </div>
    </div>

    <section class="mt-6" aria-labelledby="dice-history-title">
      <h2 id="dice-history-title" class="mb-2 font-semibold">{{ t('dice.history', { max: HISTORY_LIMIT }) }}</h2>
      <p v-if="!state.data.value.history.length" class="text-sm text-muted">{{ t('dice.historyEmpty') }}</p>
      <ol v-else class="space-y-1 text-sm" data-testid="history">
        <li v-for="(entry, index) in state.data.value.history" :key="index" class="flex justify-between gap-3 rounded-lg border border-line bg-raised px-3 py-2">
          <span>{{ entry.notation }}</span>
          <span class="font-semibold">{{ entry.total }}</span>
        </li>
      </ol>
    </section>
  </ToolPage>
</template>
