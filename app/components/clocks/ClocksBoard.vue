<script setup lang="ts">
import { clampSegments, createClock, deleteClock, moveClock, stepAll, MAX_SEGMENTS, MIN_SEGMENTS, type Clock, type ClockTone } from '~~/core/clocks'
import { clocksStateSchema, defaultClocksState, newClockId, PRESETS } from './clocksState'

const { t } = useI18n()
const state = useToolState('progressClocks', undefined, {
  defaults: defaultClocksState,
  schema: clocksStateSchema,
  label: t('clocks.stateLabel'),
})
const data = state.data

const custom = ref('6')
const customValid = computed(() => /^\d+$/.test(custom.value.trim()) && Number(custom.value) >= MIN_SEGMENTS && Number(custom.value) <= MAX_SEGMENTS)

function add(segments: number, name = t('clocks.defaultName', { number: data.value.clocks.length + 1 }), tone?: ClockTone) {
  data.value.clocks = [...data.value.clocks, createClock(newClockId(), name, clampSegments(segments), { tone })]
}
function addCustom() {
  if (customValid.value) add(Number(custom.value))
}
function update(next: Clock) {
  data.value.clocks = data.value.clocks.map(clock => (clock.id === next.id ? next : clock))
}

const canAdvance = computed(() => data.value.clocks.some(clock => clock.filled < clock.segments))
const canRewind = computed(() => data.value.clocks.some(clock => clock.filled > 0))

// One-click starters. The name is translated when the clock is created, and is editable afterwards
const templates = [
  { key: 'guardAlarm', segments: 4, tone: 'threat', dot: 'bg-band-4' },
  { key: 'arcaneRitual', segments: 6, tone: 'project', dot: 'bg-band-1' },
  { key: 'factionScheme', segments: 8, tone: 'neutral', dot: 'bg-accent' },
] as const

// The guide starts open; storage is read after mount so server and client render the same HTML
const HOW_KEY = 'how-it-works:progressClocks'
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

// Displayed order: during a drag it is a local draft; it is saved on drop
const draft = ref<Clock[] | null>(null)
const dragId = ref<string | null>(null)
const shown = computed(() => draft.value ?? data.value.clocks)
const announcement = ref('')
const listEl = ref<HTMLElement | null>(null)

function focusHandle(id: string) {
  nextTick(() => listEl.value?.querySelector<HTMLElement>(`[data-handle-for="${id}"]`)?.focus())
}
function nudge(clock: Clock, delta: -1 | 1) {
  const from = data.value.clocks.findIndex(item => item.id === clock.id)
  const to = from + delta
  if (to < 0 || to >= data.value.clocks.length) return
  data.value.clocks = moveClock(data.value.clocks, from, to)
  announcement.value = t('clocks.moved', { name: clock.name, position: to + 1, total: data.value.clocks.length })
  focusHandle(clock.id)
}
const onPointerUp = () => dragEnd(true)
const onPointerCancel = () => dragEnd(false)
function stopListening() {
  window.removeEventListener('pointermove', dragMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerCancel)
}
function dragStart(clock: Clock) {
  dragId.value = clock.id
  draft.value = [...data.value.clocks]
  // Listens on window to keep following the drag even if the pointer leaves the handle or the <li> moves
  window.addEventListener('pointermove', dragMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerCancel)
}
onBeforeUnmount(stopListening)
function dragMove(event: PointerEvent) {
  const id = dragId.value
  const list = draft.value
  if (!id || !list || !listEl.value) return
  const rects = [...listEl.value.querySelectorAll<HTMLElement>('[data-clock-id]')].map(el => el.getBoundingClientRect())
  if (rects.length !== list.length) return
  // Cards are laid out in rows: take the first row whose bottom is below the pointer (or the last one),
  // then the first card in it whose right edge is past the pointer (or the last one in that row)
  const row = rects.find(rect => event.clientY < rect.bottom) ?? rects[rects.length - 1]!
  const inRow = (rect: DOMRect) => Math.abs(rect.top - row.top) < 1
  let to = rects.findIndex(rect => inRow(rect) && event.clientX < rect.right)
  if (to < 0) to = rects.findLastIndex(inRow)
  const from = list.findIndex(clock => clock.id === id)
  if (to !== from) draft.value = moveClock(list, from, to)
}
function dragEnd(commit: boolean) {
  stopListening()
  const id = dragId.value
  const list = draft.value
  dragId.value = null
  draft.value = null
  if (!id || !list) return
  if (commit && list.some((clock, i) => clock.id !== data.value.clocks[i]?.id)) {
    data.value.clocks = list
    const clock = list.find(item => item.id === id)!
    announcement.value = t('clocks.moved', { name: clock.name, position: list.indexOf(clock) + 1, total: list.length })
  }
}

const buttonClass = 'flex gap-2 min-h-11 items-center rounded-lg border border-line bg-raised px-4 text-sm font-medium hover:bg-panel'
const chipClass = 'flex min-h-11 items-center gap-2 rounded-full border border-dashed border-line bg-bg px-3 text-sm font-medium hover:bg-panel'
</script>

<template>
  <ToolPage
    :title="t('tools.progressClocks.name')"
    :lead="t('tools.progressClocks.description')"
    audience-key="nav.gms"
    tool-id="progressClocks"
    :import-error="state.importError.value"
    :reset-label="t('clocks.stateLabel')"
    @export="state.exportJson"
    @import="state.importJson"
    @reset="state.reset"
    @dismiss-import-error="state.dismissImportError"
  >
    <div class="space-y-4">
      <details class="rounded-xl border border-line bg-soft p-3" :open="howOpen" data-testid="how-it-works" @toggle="saveHowOpen">
        <summary class="flex min-h-11 cursor-pointer items-center gap-2 font-semibold"><AppIcon name="book-open" :size="18" class="shrink-0 text-accent-ink" />{{ t('clocks.howTitle') }}</summary>
        <p class="mt-2 text-sm">{{ t('clocks.howIntro', { min: MIN_SEGMENTS, max: MAX_SEGMENTS }) }}</p>
        <ul class="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>{{ t('clocks.howThreat') }}</li>
          <li>{{ t('clocks.howProject') }}</li>
          <li>{{ t('clocks.howFill') }}</li>
        </ul>
      </details>

      <div class="space-y-3 rounded-xl border border-line bg-raised p-3" data-testid="adder">
        <fieldset class="flex flex-wrap items-end gap-2">
          <legend class="mb-1 font-semibold flex items-center gap-2"><AppIcon name="plus" :size="18" class="shrink-0 text-accent-ink" />{{ t('clocks.addClock') }}</legend>
          <button v-for="size in PRESETS" :key="size" type="button" :class="buttonClass" :data-testid="`add-${size}`" @click="add(size)"><AppIcon name="plus" :size="16" class="shrink-0" />
            {{ t('clocks.preset', { segments: size }) }}
          </button>
          <form class="flex items-end gap-2" novalidate @submit.prevent="addCustom">
            <div>
              <label for="clock-custom" class="block text-sm text-muted">{{ t('clocks.custom', { min: MIN_SEGMENTS, max: MAX_SEGMENTS }) }}</label>
              <input
                id="clock-custom"
                v-model="custom"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                :aria-invalid="customValid ? undefined : 'true'"
                class="min-h-11 w-24 rounded-lg border border-line bg-raised px-3"
                data-testid="custom"
              >
            </div>
            <button type="submit" :class="buttonClass" :disabled="!customValid" data-testid="add-custom"><AppIcon name="plus" :size="16" class="shrink-0" />{{ t('clocks.addCustom') }}</button>
          </form>
        </fieldset>
        <div role="group" aria-labelledby="clock-templates" class="flex flex-wrap items-center gap-2">
          <span id="clock-templates" class="w-full text-sm font-semibold">{{ t('clocks.templatesTitle') }}</span>
          <button v-for="item in templates" :key="item.key" type="button" :class="chipClass" :data-testid="`template-${item.key}`" @click="add(item.segments, t(`clocks.templates.${item.key}`), item.tone)">
            <span class="size-2.5 shrink-0 rounded-full" :class="item.dot" aria-hidden="true" />{{ t('clocks.templateOption', { name: t(`clocks.templates.${item.key}`), segments: item.segments }) }}
          </button>
        </div>
      </div>

      <div v-if="data.clocks.length > 0" class="flex flex-wrap gap-2">
        <button type="button" :class="buttonClass" class="gap-2" :disabled="!canAdvance" data-testid="advance-all" @click="data.clocks = stepAll(data.clocks, 1)">
          <AppIcon name="chevrons-up" :size="18" />{{ t('clocks.advanceAll') }}
        </button>
        <button type="button" :class="buttonClass" class="gap-2" :disabled="!canRewind" data-testid="rewind-all" @click="data.clocks = stepAll(data.clocks, -1)">
          <AppIcon name="chevrons-down" :size="18" />{{ t('clocks.rewindAll') }}
        </button>
      </div>

      <div v-if="data.clocks.length === 0" class="rounded-xl border border-dashed border-line bg-raised px-4 py-6 text-center" data-testid="empty">
        <p class="mb-3 text-muted">{{ t('clocks.empty') }}</p>
        <div class="flex flex-wrap justify-center gap-2">
          <button v-for="item in templates" :key="item.key" type="button" :class="chipClass" :data-testid="`template-${item.key}`" @click="add(item.segments, t(`clocks.templates.${item.key}`), item.tone)">
            <span class="size-2.5 shrink-0 rounded-full" :class="item.dot" aria-hidden="true" />{{ t('clocks.templateOption', { name: t(`clocks.templates.${item.key}`), segments: item.segments }) }}
          </button>
        </div>
      </div>
      <ul v-else ref="listEl" class="grid gap-4 md:grid-cols-2">
        <ClocksClock
          v-for="clock in shown"
          :key="clock.id"
          :clock="clock"
          :dragging="dragId === clock.id"
          @update="update"
          @nudge="nudge(clock, $event)"
          @drag-start="dragStart(clock)"
          @delete="data.clocks = deleteClock(data.clocks, clock.id)"
        />
      </ul>
      <p class="sr-only" role="status" aria-live="polite" data-testid="announcer">{{ announcement }}</p>
    </div>
  </ToolPage>
</template>
