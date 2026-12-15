<script setup lang="ts">
import { addDie, formatNotation, parseNotation, roll, rollWithValues, supports3d, MAX_DICE_3D, type DiceError, type DiceNotation, type Fallback3dReason, type RollResult } from '~~/core/dice'
import { TrayError, type TrayFailure } from './diceBoxEngine'
import { defaultDiceState, diceStateSchema, HISTORY_LIMIT, type HistoryEntry } from './diceState'
import Dice3dSwitch from './Dice3dSwitch.vue'
import DiceTray3d from './DiceTray3d.vue'
import DieSilhouette from './DieSilhouette.vue'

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

const input = ref('')
const error = ref<DiceError | null>(null)
const quickDice = [4, 6, 8, 10, 12, 20, 100] as const
// Not persisted: re-keys the result so every roll animates, even when it repeats the previous one
const rollId = ref(0)

// 3D dice are opt-in: nothing of them is loaded while the switch is off
const THREE_D_KEY = 'dice-3d-enabled'
const threeD = ref(false)
// The tray is only mounted (and so only downloaded) when this device can actually use it
const showTray = ref(false)
const tray = useTemplateRef('tray')
const rolling = ref(false)
// Why the last roll was made in 2D although 3D dice are on
const fallback = ref<Fallback3dReason | Exclude<TrayFailure, 'cancelled'> | null>(null)
let webgl: boolean | undefined
let unmounted = false

function hasWebgl(): boolean {
  const canvas = document.createElement('canvas')
  const context = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null
  // Browsers allow only a few live contexts, so the probe gives its own back
  context?.getExtension('WEBGL_lose_context')?.loseContext()
  return Boolean(context)
}

function refreshEnvironment() {
  webgl ??= hasWebgl()
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  showTray.value = threeD.value && webgl && !reducedMotion
  return { reducedMotion, webgl }
}

onMounted(() => {
  try {
    threeD.value = window.localStorage.getItem(THREE_D_KEY) === 'true'
  }
  catch {
    // Storage can be blocked: 3D dice just stay off
  }
  if (threeD.value) refreshEnvironment()
})
onBeforeUnmount(() => {
  unmounted = true
})

// The switch moves between the tray header and the formula row, so it is a new element afterwards
const switchEl = useTemplateRef('switchEl')
async function toggle3d() {
  const hadFocus = document.activeElement?.getAttribute('role') === 'switch'
  threeD.value = !threeD.value
  fallback.value = null
  if (threeD.value) refreshEnvironment()
  else showTray.value = false
  try {
    window.localStorage.setItem(THREE_D_KEY, String(threeD.value))
  }
  catch {
    // Storage can be blocked: the choice lasts only for this visit
  }
  if (!hadFocus) return
  await nextTick()
  switchEl.value?.focus()
}

const latest = computed<HistoryEntry | undefined>(() => state.data.value.history[0] as HistoryEntry | undefined)
const errorMessage = computed(() => error.value
  ? t(`dice.errors.${error.value.code}`, { ...error.value.params, position: error.value.position + 1 })
  : '')

function save(notation: DiceNotation, result: RollResult) {
  const entry = { notation: formatNotation(notation), ...result }
  state.data.value.history = [entry, ...state.data.value.history].slice(0, HISTORY_LIMIT)
  rollId.value++
}
const roll2d = (notation: DiceNotation) => save(notation, roll(notation, Math.random))

// Rolls with the dice in the tray; whatever goes wrong, the roll still happens in 2D
async function roll3d(notation: DiceNotation) {
  rolling.value = true
  try {
    // The tray may have just been mounted
    await nextTick()
    const faces = await tray.value!.roll(notation)
    if (unmounted) return
    // Faces that arrive after the switch was turned off are ignored
    if (threeD.value) save(notation, rollWithValues(notation, faces))
    else roll2d(notation)
  }
  catch (failure) {
    if (unmounted) return
    const reason = failure instanceof TrayError ? failure.reason : 'rollFailed'
    // Cancelled means the player switched 3D off: there is nothing to explain
    if (reason !== 'cancelled' && threeD.value) fallback.value = reason
    roll2d(notation)
  }
  finally {
    rolling.value = false
  }
}

// Rolls a notation and saves it at the top of the history; returns false if it is not valid
// or if the previous 3D dice are still rolling
function rollText(text: string, fromInput: boolean): boolean {
  if (rolling.value) return false
  const parsed = parseNotation(text)
  if (!parsed.ok) {
    if (fromInput) error.value = parsed.error
    return false
  }
  error.value = null
  fallback.value = null
  const { notation } = parsed
  if (!threeD.value || !notation.terms.some(term => term.kind === 'dice')) {
    roll2d(notation)
    return true
  }
  const support = supports3d(notation, refreshEnvironment())
  if (support.supported) {
    void roll3d(notation)
  }
  else {
    fallback.value = support.reason
    roll2d(notation)
  }
  return true
}

const submit = () => { rollText(input.value, true) }
// Guide examples show what a notation does, so they roll it straight away
const rollExample = (text: string) => {
  input.value = text
  rollText(text, true)
}

// Quick buttons only write the formula; the Roll button rolls it
function fill(text: string) {
  input.value = text
  error.value = null
}
function addQuick(sides: number) {
  const result = addDie(input.value, sides)
  if (result.ok) fill(result.text)
  else error.value = result.error
}
// Adding the class again restarts its animation, so every press is seen
function replay(element: Element, name: string) {
  element.classList.remove(name)
  // Reading a layout value makes the browser apply the removal first
  void (element as HTMLElement).offsetWidth
  element.classList.add(name)
}
// A quick button moves no focus and rolls nothing, so it shows that the press reached the formula
function pressFeedback(event: Event) {
  if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) replay(event.currentTarget as Element, 'quick-pop')
  replay(notationEl.value!, 'formula-flash')
}
const formulaStatus = computed(() => (input.value ? t('dice.formulaNow', { formula: input.value }) : ''))
const notationEl = useTemplateRef('notationEl')
function clearInput() {
  fill('')
  notationEl.value?.focus()
}

const buttonClass = 'flex gap-2 min-h-11 items-center justify-center rounded-lg border border-line bg-raised px-4 text-sm font-medium hover:bg-panel disabled:opacity-50'
// Icon over label, so that every quick button fits on one row from tablet width up
const quickClass = 'flex min-h-13 min-w-11 flex-col items-center justify-center gap-0.5 rounded-lg border border-line bg-raised px-1 py-1 text-xs font-medium hover:bg-panel sm:flex-1'
const rollModes = [
  { id: 'advantage', notation: '2d20kh1', short: 'advantageShort', icon: 'chevrons-up' },
  { id: 'disadvantage', notation: '2d20kl1', short: 'disadvantageShort', icon: 'chevrons-down' },
] as const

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
    <template v-if="showTray" #stage>
      <DiceTray3d ref="tray">
        <template #tools>
          <Dice3dSwitch ref="switchEl" :checked="threeD" @toggle="toggle3d" />
        </template>
      </DiceTray3d>
    </template>

    <template #result>
      <div aria-live="polite" data-testid="result-card">
        <DiceResult v-if="latest" :key="rollId" :entry="latest" />
        <p v-else class="text-muted">{{ t('dice.empty') }}</p>
      </div>
    </template>

    <template #history>
      <section aria-labelledby="dice-history-title">
        <h2 id="dice-history-title" class="mb-2 font-semibold flex items-center gap-2"><AppIcon name="history" :size="18" class="shrink-0 text-accent-ink" />{{ t('dice.history', { max: HISTORY_LIMIT }) }}</h2>
        <p v-if="!state.data.value.history.length" class="text-sm text-muted">{{ t('dice.historyEmpty') }}</p>
        <ol v-else class="space-y-1 text-sm" data-testid="history-list">
          <li v-for="(entry, index) in state.data.value.history" :key="index" class="flex justify-between gap-3 rounded-lg border border-line bg-raised px-3 py-2">
            <span class="flex items-center gap-2"><AppIcon name="dice" :size="14" class="shrink-0 text-muted" />{{ entry.notation }}</span>
            <span class="font-semibold">{{ entry.total }}</span>
          </li>
        </ol>
      </section>
    </template>

    <section aria-labelledby="dice-roll-title" data-testid="roll-card">
      <h2 id="dice-roll-title" class="mb-2 text-base font-semibold">{{ t('dice.rollCard') }}</h2>

      <div data-testid="formula-section">
        <GuideHint>{{ t('dice.hintFormula') }}</GuideHint>
        <form class="space-y-2" novalidate @submit.prevent="submit">
          <label for="dice-notation" class="block text-sm text-muted">{{ t('dice.notation') }}</label>
          <div class="flex flex-wrap items-center gap-2" data-testid="formula-row">
            <input
              id="dice-notation"
              ref="notationEl"
              v-model="input"
              type="text"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              :placeholder="t('dice.placeholder')"
              :aria-invalid="error ? 'true' : undefined"
              :aria-describedby="error ? 'dice-error' : 'dice-help'"
              class="min-h-11 min-w-0 flex-1 basis-28 rounded-lg border border-line bg-raised px-3"
              data-testid="notation"
            >
            <button type="button" :class="buttonClass" class="min-w-11 !px-0" :aria-label="t('dice.clear')" :title="t('dice.clear')" data-testid="clear" @click="clearInput"><AppIcon name="x" :size="18" class="shrink-0" /></button>
            <button type="submit" class="flex min-h-11 items-center gap-1.5 rounded-lg bg-accent px-5 font-medium text-on-accent disabled:opacity-50" :disabled="rolling" data-testid="roll"><AppIcon name="dice" :size="18" class="shrink-0" />{{ t('dice.roll') }}</button>
            <!-- Without a tray (3D off, or 3D that this device cannot show) the switch lives here -->
            <Dice3dSwitch v-if="!showTray" ref="switchEl" :checked="threeD" @toggle="toggle3d" />
          </div>
          <p v-if="error" id="dice-error" role="alert" class="text-sm text-danger flex items-start gap-1.5" data-testid="error"><AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ errorMessage }}</p>
          <p v-else id="dice-help" class="text-sm text-muted">{{ t('dice.help', { maxDice: 100, maxSides: 1000 }) }}</p>
        </form>
      </div>

      <div class="mt-3 border-t border-line pt-3" data-testid="quick-section">
        <h3 class="mb-1 text-sm font-semibold">{{ t('dice.addDice') }}</h3>
        <GuideHint>{{ t('dice.hintQuick') }}</GuideHint>
        <p id="dice-quick-hint" class="mb-2 text-sm text-muted">{{ t('dice.quickHint') }}</p>
        <div class="grid grid-cols-5 gap-1.5 sm:flex" role="group" :aria-label="t('dice.addDice')" aria-describedby="dice-quick-hint">
          <button v-for="sides in quickDice" :key="sides" type="button" :class="quickClass" :data-testid="`quick-d${sides}`" @click="addQuick(sides); pressFeedback($event)">
            <DieSilhouette :sides="sides" class="size-5 shrink-0" shape-class="fill-none stroke-current stroke-[4]" detail-class="stroke-current stroke-2" />{{ `d${sides}` }}
          </button>
          <button v-for="mode in rollModes" :key="mode.id" type="button" :class="quickClass" :aria-label="t(`dice.${mode.id}`)" :title="t(`dice.${mode.id}`)" :data-testid="mode.id" @click="fill(mode.notation); pressFeedback($event)">
            <AppIcon :name="mode.icon" :size="20" class="shrink-0" />{{ t(`dice.${mode.short}`) }}
          </button>
        </div>
        <!-- Pressing a quick button moves no focus, so the new formula is announced -->
        <p class="sr-only" role="status" data-testid="formula-status">{{ formulaStatus }}</p>
      </div>
    </section>

    <HowItWorks tool-id="diceRoller" class="mt-4" data-testid="how-it-works">
      <p>{{ t('dice.howIntro') }}</p>
      <ul class="mt-2 space-y-2 text-sm">
        <li v-for="example in examples" :key="example.notation" class="flex items-center gap-3">
          <button type="button" class="min-h-11 min-w-24 shrink-0 rounded-full border border-line bg-raised px-3 font-mono hover:bg-panel disabled:opacity-50" :disabled="rolling" data-testid="example" @click="rollExample(example.notation)">{{ example.notation }}</button>
          <span>{{ t(`dice.${example.key}`) }}</span>
        </li>
      </ul>
    </HowItWorks>

    <div role="status">
      <p v-if="fallback" class="mt-4 flex items-start gap-2 rounded-lg border border-line bg-soft p-3 text-sm" data-testid="fallback-note">
        <AppIcon name="info" :size="16" class="mt-0.5 shrink-0" />
        <span><b>{{ t('dice.threeD.fallbackTitle') }}</b> {{ t(`dice.threeD.reasons.${fallback}`, { max: MAX_DICE_3D }) }}</span>
      </p>
    </div>

  </ToolPage>
</template>

<style scoped>
.quick-pop {
  animation: quick-pop 150ms ease-out;
}

/* Only the start is given: the field fades back to its own colours */
.formula-flash {
  animation: formula-flash 600ms ease-out;
}

@keyframes quick-pop {
  50% {
    transform: scale(1.12);
    border-color: var(--accent);
  }
}

@keyframes formula-flash {
  from {
    background-color: var(--soft);
    border-color: var(--accent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 45%, transparent);
  }
}
</style>
