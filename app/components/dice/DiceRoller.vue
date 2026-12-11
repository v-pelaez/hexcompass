<script setup lang="ts">
import { formatNotation, parseNotation, roll, type DiceError } from '~~/core/dice'
import { defaultDiceState, diceStateSchema, HISTORY_LIMIT, type HistoryEntry } from './diceState'

const { t } = useI18n()
const state = useToolState('diceRoller', undefined, {
  defaults: defaultDiceState,
  schema: diceStateSchema,
  label: t('dice.stateLabel'),
})

// Each example is a notation the roller accepts, with the key of the text that explains it
const examples = [
  { key: 'howSum', notation: '2d6+3' },
  { key: 'howKeep', notation: '4d6kh3' },
  { key: 'howAdvantage', notation: '2d20kh1' },
  { key: 'howDisadvantage', notation: '2d20kl1' },
  { key: 'howPercentile', notation: 'd%' },
] as const

// The guide starts open; storage is read after mount so server and client render the same HTML
const HOW_KEY = 'how-it-works:diceRoller'
const howOpen = ref(true)
onMounted(() => {
  try {
    howOpen.value = window.localStorage.getItem(HOW_KEY) !== 'false'
  }
  catch {
    // Storage can be blocked: the guide just stays open
  }
})
function saveHowOpen(event: Event) {
  howOpen.value = (event.target as HTMLDetailsElement).open
  try {
    window.localStorage.setItem(HOW_KEY, String(howOpen.value))
  }
  catch {
    // Storage can be blocked: the choice lasts only for this visit
  }
}

const input = ref('')
const error = ref<DiceError | null>(null)
const quickDice = [4, 6, 8, 10, 12, 20] as const
// Not persisted: re-keys the result so every roll animates, even when it repeats the previous one
const rollId = ref(0)

const latest = computed<HistoryEntry | undefined>(() => state.data.value.history[0] as HistoryEntry | undefined)
const errorMessage = computed(() => error.value
  ? t(`dice.errors.${error.value.code}`, { ...error.value.params, position: error.value.position + 1 })
  : '')

// Rolls a notation and saves it at the top of the history; returns false if it is not valid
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
  rollId.value++
  return true
}

const submit = () => { rollText(input.value, true) }
const quick = (text: string) => {
  input.value = text
  rollText(text, true)
}

const buttonClass = 'flex gap-2 min-h-11 items-center justify-center rounded-lg border border-line bg-raised px-4 text-sm font-medium hover:bg-panel'

defineExpose({ input, rollText })
</script>

<template>
  <ToolPage
    :title="t('tools.diceRoller.name')"
    :lead="t('tools.diceRoller.description')"
    audience-key="audience.both"
    tool-id="diceRoller"
    :import-error="state.importError.value"
    :reset-label="t('dice.stateLabel')"
    @export="state.exportJson"
    @import="state.importJson"
    @reset="state.reset"
    @dismiss-import-error="state.dismissImportError"
  >
    <template #result>
      <div aria-live="polite" data-testid="result-card">
        <DiceResult v-if="latest" :key="rollId" :entry="latest" />
        <p v-else class="text-muted">{{ t('dice.empty') }}</p>
      </div>
    </template>

    <details class="mb-4 rounded-xl border border-line bg-soft p-3" :open="howOpen" data-testid="how-it-works" @toggle="saveHowOpen">
      <summary class="flex min-h-11 cursor-pointer items-center gap-2 font-semibold"><AppIcon name="book-open" :size="18" class="shrink-0 text-accent-ink" />{{ t('dice.howTitle') }}</summary>
      <p class="mt-2 text-sm">{{ t('dice.howIntro') }}</p>
      <ul class="mt-2 space-y-2 text-sm">
        <li v-for="example in examples" :key="example.notation" class="flex items-center gap-3">
          <button type="button" class="min-h-11 min-w-24 shrink-0 rounded-full border border-line bg-raised px-3 font-mono hover:bg-panel" data-testid="example" @click="quick(example.notation)">{{ example.notation }}</button>
          <span>{{ t(`dice.${example.key}`) }}</span>
        </li>
      </ul>
    </details>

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
        <button type="submit" class="flex min-h-11 items-center rounded-lg bg-accent px-5 font-medium text-on-accent" data-testid="roll"><AppIcon name="dice" :size="18" class="shrink-0" />{{ t('dice.roll') }}</button>
      </div>
      <p v-if="error" id="dice-error" role="alert" class="text-sm text-danger flex items-start gap-1.5" data-testid="error"><AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ errorMessage }}</p>
      <p v-else id="dice-help" class="text-sm text-muted">{{ t('dice.help', { maxDice: 100, maxSides: 1000 }) }}</p>
    </form>

    <div class="mt-6">
      <h2 class="mb-2 font-semibold flex items-center gap-2"><AppIcon name="zap" :size="18" class="shrink-0 text-accent-ink" />{{ t('dice.quick') }}</h2>
      <div class="flex flex-wrap gap-2" role="group" :aria-label="t('dice.quick')">
        <button v-for="sides in quickDice" :key="sides" type="button" :class="buttonClass" :data-testid="`quick-d${sides}`" @click="quick(`1d${sides}`)">{{ `d${sides}` }}</button>
        <button type="button" :class="buttonClass" data-testid="quick-d100" @click="quick('1d100')">{{ `d${100}` }}</button>
        <button type="button" :class="buttonClass" data-testid="advantage" @click="quick('2d20kh1')">{{ t('dice.advantage') }}</button>
        <button type="button" :class="buttonClass" data-testid="disadvantage" @click="quick('2d20kl1')">{{ t('dice.disadvantage') }}</button>
      </div>
    </div>

    <section class="mt-6" aria-labelledby="dice-history-title">
      <h2 id="dice-history-title" class="mb-2 font-semibold flex items-center gap-2"><AppIcon name="history" :size="18" class="shrink-0 text-accent-ink" />{{ t('dice.history', { max: HISTORY_LIMIT }) }}</h2>
      <p v-if="!state.data.value.history.length" class="text-sm text-muted">{{ t('dice.historyEmpty') }}</p>
      <ol v-else class="space-y-1 text-sm" data-testid="history">
        <li v-for="(entry, index) in state.data.value.history" :key="index" class="flex justify-between gap-3 rounded-lg border border-line bg-raised px-3 py-2">
          <span class="flex items-center gap-2"><AppIcon name="dice" :size="14" class="shrink-0 text-muted" />{{ entry.notation }}</span>
          <span class="font-semibold">{{ entry.total }}</span>
        </li>
      </ol>
    </section>
  </ToolPage>
</template>
