<script setup lang="ts">
import { clickSegment, resizeClock, stepClock, renameClock, MAX_SEGMENTS, MIN_SEGMENTS, type Clock } from '~~/core/clocks'
import { segmentPath } from './clocksState'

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
const cross = '×'

const label = computed(() => t('clocks.progress', { filled: props.clock.filled, segments: props.clock.segments }))
const sizes = Array.from({ length: MAX_SEGMENTS - MIN_SEGMENTS + 1 }, (_, i) => MIN_SEGMENTS + i)
const buttonClass = 'flex gap-2 min-h-11 min-w-11 items-center justify-center rounded-lg border border-line bg-raised px-3 hover:bg-panel disabled:opacity-50'
const KEY_DELTAS: Record<string, -1 | 1> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }
function onHandleKey(event: KeyboardEvent) {
  const delta = KEY_DELTAS[event.key]
  if (!delta) return
  event.preventDefault()
  emit('nudge', delta)
}
function onPointerDown(event: PointerEvent) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  // El seguimiento del arrastre lo hace el tablero con listeners en window: al reordenar, Vue mueve este <li>
  // en el DOM y eso soltaría una captura de puntero, dejando el arrastre colgado
  emit('dragStart', event)
}
const inputClass = 'min-h-11 rounded-lg border border-line bg-raised px-3'
</script>

<template>
  <li
    class="flex flex-wrap items-center gap-4 rounded-lg border border-line p-3"
    :class="dragging ? 'bg-panel opacity-80 shadow-lg' : ''"
    :data-clock-id="clock.id"
    data-testid="clock"
  >
    <button
      type="button"
      class="flex min-h-11 min-w-11 cursor-grab touch-none select-none items-center justify-center rounded-lg border border-line bg-raised hover:bg-panel active:cursor-grabbing"
      :aria-label="t('clocks.reorder', { name: clock.name })"
      :data-handle-for="clock.id"
      data-testid="handle"
      @keydown="onHandleKey"
      @pointerdown="onPointerDown"
    >
      <AppIcon name="grip-vertical" />
    </button>
    <svg viewBox="0 0 100 100" class="size-28 shrink-0" role="img" :aria-label="`${clock.name}: ${label}`" data-testid="clock-svg">
      <path
        v-for="n in clock.segments"
        :key="n"
        :d="segmentPath(n - 1, clock.segments)"
        :class="n <= clock.filled ? 'fill-accent' : 'fill-panel'"
        class="cursor-pointer stroke-line"
        stroke-width="1"
        data-testid="segment"
        @click="emit('update', clickSegment(clock, n))"
      />
    </svg>
    <div class="min-w-0 flex-1 space-y-2">
      <div>
        <label :for="`clock-name-${clock.id}`" class="block text-sm text-muted">{{ t('clocks.name') }}</label>
        <input
          :id="`clock-name-${clock.id}`"
          :value="clock.name"
          type="text"
          autocomplete="off"
          :class="inputClass"
          class="w-full"
          data-testid="clock-name"
          @input="emit('update', renameClock(clock, ($event.target as HTMLInputElement).value))"
        >
      </div>
      <div class="flex flex-wrap items-end gap-2">
        <button type="button" :class="buttonClass" :aria-label="t('clocks.remove')" :disabled="clock.filled <= 0" data-testid="minus" @click="emit('update', stepClock(clock, -1))">{{ minus }}</button>
        <span class="min-w-16 text-center font-semibold" aria-live="polite" data-testid="clock-label">{{ label }}</span>
        <button type="button" :class="buttonClass" :aria-label="t('clocks.add')" :disabled="clock.filled >= clock.segments" data-testid="plus" @click="emit('update', stepClock(clock, 1))">{{ plus }}</button>
        <div>
          <label :for="`clock-size-${clock.id}`" class="block text-sm text-muted">{{ t('clocks.segments') }}</label>
          <select :id="`clock-size-${clock.id}`" :value="clock.segments" :class="inputClass" data-testid="clock-size" @change="emit('update', resizeClock(clock, Number(($event.target as HTMLSelectElement).value)))">
            <option v-for="size in sizes" :key="size" :value="size">{{ size }}</option>
          </select>
        </div>
      </div>
      <div class="flex gap-2">
        <button type="button" :class="buttonClass" :aria-label="t('clocks.delete')" data-testid="delete" @click="emit('delete')"><AppIcon name="trash-2" :size="16" class="shrink-0" />{{ cross }}</button>
      </div>
    </div>
  </li>
</template>
