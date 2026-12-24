<script setup lang="ts">
import { clickSegment, isComplete, resizeClock, setNote, setTone, stepClock, renameClock, CLOCK_TONES, MAX_NOTE_LENGTH, MAX_SEGMENTS, MIN_SEGMENTS, type Clock, type ClockTone } from '~~/core/clocks'
import { segmentPath } from './clocksState'
import ClocksSegmentPicker from './ClocksSegmentPicker.vue'

const props = defineProps<{ clock: Clock, dragging?: boolean }>()
const emit = defineEmits<{
  update: [clock: Clock]
  delete: []
  dragStart: [event: PointerEvent]
  nudge: [delta: -1 | 1]
}>()

const { t } = useI18n()
const plus = '+'
const minus = '-'

const label = computed(() => t('clocks.progress', { filled: props.clock.filled, segments: props.clock.segments }))
const buttonClass = 'flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-line bg-panel px-3 font-bold hover:bg-bg disabled:opacity-50'

// Full class names so Tailwind can find them. The band tokens are never used as a background under text
const TONES: Record<ClockTone, { fill: string, text: string, border: string, ring: string }> = {
  neutral: { fill: 'fill-accent', text: 'text-accent-ink', border: 'border-accent', ring: 'ring-accent' },
  threat: { fill: 'fill-band-4', text: 'text-band-4', border: 'border-band-4', ring: 'ring-band-4' },
  project: { fill: 'fill-band-1', text: 'text-band-1', border: 'border-band-1', ring: 'ring-band-1' },
}
const tone = computed(() => TONES[props.clock.tone])
const complete = computed(() => isComplete(props.clock))

// Segment under the pointer or keyboard focus: previews what clicking it would change
const preview = ref<number | null>(null)
const previewFilled = computed(() => (preview.value === null ? null : clickSegment(props.clock, preview.value).filled))
function previewOf(n: number): 'fill' | 'clear' | undefined {
  const next = previewFilled.value
  if (next === null) return undefined
  const filled = n <= props.clock.filled
  if (filled === n <= next) return undefined
  return filled ? 'clear' : 'fill'
}
function segmentClass(n: number) {
  const mark = previewOf(n)
  if (mark === 'fill') return [tone.value.fill, 'opacity-50 stroke-fg stroke-2']
  if (mark === 'clear') return [tone.value.fill, 'opacity-40 stroke-fg stroke-2 [stroke-dasharray:3_2]']
  return [n <= props.clock.filled ? tone.value.fill : 'fill-panel', 'stroke-line stroke-[1.5]']
}
function onPointerEnter(event: PointerEvent, n: number) {
  // Touch has no hover: the preview would stay stuck after the tap
  if (event.pointerType !== 'touch') preview.value = n
}
function pick(n: number) {
  preview.value = null
  emit('update', clickSegment(props.clock, n))
}

// The dial is a single tab stop; arrow keys move between its segments
const focused = ref<number | null>(null)
const tabStop = computed(() => Math.min(Math.max(focused.value ?? props.clock.filled, 1), props.clock.segments))
const dialEl = ref<SVGSVGElement | null>(null)
function onSegmentFocus(n: number) {
  focused.value = n
  preview.value = n
}
function onSegmentKey(event: KeyboardEvent, n: number) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    pick(n)
    return
  }
  const delta = KEY_DELTAS[event.key]
  if (!delta) return
  event.preventDefault()
  const total = props.clock.segments
  const next = ((n - 1 + delta + total) % total) + 1
  dialEl.value?.querySelectorAll<SVGPathElement>('path')[next - 1]?.focus()
}
const KEY_DELTAS: Record<string, -1 | 1> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }
function onHandleKey(event: KeyboardEvent) {
  const delta = KEY_DELTAS[event.key]
  if (!delta) return
  event.preventDefault()
  emit('nudge', delta)
}
function onPointerDown(event: PointerEvent) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  // The board tracks the drag with listeners on window: when reordering, Vue moves this <li>
  // in the DOM, which would release a pointer capture and leave the drag stuck
  emit('dragStart', event)
}
const inputClass = 'min-h-11 rounded-lg border border-line bg-bg px-3'
</script>

<template>
  <!-- Completing only recolours: the extra weight of the accent is a ring (a shadow), which takes no space -->
  <li
    class="flex flex-col gap-3 rounded-xl border bg-raised p-3.5 motion-safe:transition-[border-color,box-shadow,background-color] motion-safe:duration-200"
    :class="[complete ? `clock-complete ring-1 ${tone.border} ${tone.ring}` : 'border-line', dragging ? 'opacity-80 shadow-lg' : '']"
    :data-clock-id="clock.id"
    :data-tone="clock.tone"
    data-testid="clock"
  >
    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        class="flex min-h-11 min-w-11 cursor-grab touch-none select-none items-center justify-center rounded-lg border border-line bg-panel text-muted hover:bg-bg active:cursor-grabbing"
        :aria-label="t('clocks.reorder', { name: clock.name })"
        :data-handle-for="clock.id"
        data-testid="handle"
        @keydown="onHandleKey"
        @pointerdown="onPointerDown"
      >
        <AppIcon name="grip-vertical" />
      </button>
      <div class="ml-auto flex flex-wrap gap-1" role="group" :aria-label="t('clocks.tone')">
        <button
          v-for="option in CLOCK_TONES"
          :key="option"
          type="button"
          class="min-h-11 rounded-full border px-3 text-xs font-semibold"
          :class="clock.tone === option ? `bg-panel ${TONES[option].border} ${TONES[option].text}` : 'border-line bg-bg text-muted hover:bg-panel'"
          :aria-pressed="clock.tone === option"
          :data-testid="`tone-${option}`"
          @click="emit('update', setTone(clock, option))"
        >
          {{ t(`clocks.tones.${option}`) }}
        </button>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-4">
      <div class="mx-auto flex flex-none flex-col items-center gap-1.5">
        <svg ref="dialEl" viewBox="0 0 100 100" class="size-32" role="group" :aria-label="`${clock.name}: ${label}`" data-testid="clock-svg" @pointerleave="preview = null">
          <path
            v-for="n in clock.segments"
            :key="n"
            :d="segmentPath(n - 1, clock.segments)"
            :class="segmentClass(n)"
            class="cursor-pointer focus-visible:stroke-fg focus-visible:stroke-[3] motion-safe:transition-[fill,opacity,stroke] motion-safe:duration-200"
            role="button"
            :tabindex="n === tabStop ? 0 : -1"
            :aria-label="t('clocks.segment', { number: n, segments: clock.segments })"
            :data-preview="previewOf(n)"
            data-testid="segment"
            @click="pick(n)"
            @keydown="onSegmentKey($event, n)"
            @pointerenter="onPointerEnter($event, n)"
            @focus="onSegmentFocus(n)"
            @blur="preview = null"
          />
        </svg>
        <!-- Always rendered so its room is reserved; hidden (also from screen readers) until the clock is full -->
        <span
          class="flex items-center gap-1 rounded-full border bg-panel px-2.5 py-0.5 text-xs font-bold motion-safe:transition-[opacity,transform] motion-safe:duration-200"
          :class="[tone.border, tone.text, complete ? 'opacity-100 scale-100' : 'invisible opacity-0 motion-safe:scale-90']"
          :data-testid="complete ? 'completed' : undefined"
        >
          <AppIcon name="circle-check" :size="14" class="shrink-0" />{{ t('clocks.completed') }}
        </span>
      </div>
      <div class="min-w-0 flex-[1_1_10rem] space-y-2">
        <div>
          <label :for="`clock-name-${clock.id}`" class="block text-xs text-muted">{{ t('clocks.name') }}</label>
          <input
            :id="`clock-name-${clock.id}`"
            :value="clock.name"
            type="text"
            autocomplete="off"
            :class="inputClass"
            class="w-full font-semibold"
            data-testid="clock-name"
            @input="emit('update', renameClock(clock, ($event.target as HTMLInputElement).value))"
          >
        </div>
        <div>
          <label :for="`clock-note-${clock.id}`" class="block text-xs text-muted">{{ t('clocks.note') }}</label>
          <input
            :id="`clock-note-${clock.id}`"
            :value="clock.note"
            type="text"
            autocomplete="off"
            :maxlength="MAX_NOTE_LENGTH"
            :placeholder="t('clocks.notePlaceholder')"
            :class="inputClass"
            class="w-full text-sm"
            data-testid="clock-note"
            @input="emit('update', setNote(clock, ($event.target as HTMLInputElement).value))"
          >
        </div>
        <ClocksSegmentPicker :input-id="`clock-size-${clock.id}`" :label="t('clocks.segments', { min: MIN_SEGMENTS, max: MAX_SEGMENTS })" :value="clock.segments" testid="clock-size" @change="emit('update', resizeClock(clock, $event))" />
      </div>
    </div>

    <div class="mt-auto flex flex-wrap items-center gap-2 border-t border-line pt-2">
      <div class="flex items-center gap-1.5">
        <button type="button" :class="buttonClass" :aria-label="t('clocks.remove')" :disabled="clock.filled <= 0" data-testid="minus" @click="emit('update', stepClock(clock, -1))">{{ minus }}</button>
        <span class="min-w-[4.5rem] whitespace-nowrap text-center text-sm font-bold tabular-nums" :class="tone.text" aria-live="polite" data-testid="clock-label">{{ label }}</span>
        <button type="button" :class="buttonClass" :aria-label="t('clocks.add')" :disabled="clock.filled >= clock.segments" data-testid="plus" @click="emit('update', stepClock(clock, 1))">{{ plus }}</button>
      </div>
      <button type="button" :class="buttonClass" class="ml-auto text-muted" :aria-label="t('clocks.delete')" data-testid="delete" @click="emit('delete')"><AppIcon name="trash-2" :size="16" class="shrink-0" /></button>
    </div>
  </li>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .clock-complete {
    animation: clock-complete-pulse 420ms ease-out;
  }
}

@keyframes clock-complete-pulse {
  0% {
    transform: scale(1);
  }
  40% {
    transform: scale(1.015);
  }
  100% {
    transform: scale(1);
  }
}
</style>
