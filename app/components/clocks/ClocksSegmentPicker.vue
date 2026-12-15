<script setup lang="ts">
import { clampSegments, MAX_SEGMENTS, MIN_SEGMENTS } from '~~/core/clocks'

// Stepper plus number field: any whole number of segments, never outside the limits
const props = defineProps<{ inputId: string, label: string, value: number, testid: string }>()
const emit = defineEmits<{ change: [segments: number] }>()
const { t } = useI18n()
const plus = '+'
const minus = '−'

// Committed on `change`, not on every keystroke: typing "12" passes through "1"
function commit(event: Event) {
  const field = event.target as HTMLInputElement
  const typed = field.value.trim()
  const next = typed === '' || !Number.isFinite(Number(typed)) ? props.value : clampSegments(Number(typed))
  // Written back by hand: Vue does not patch the field when the number stays the same
  field.value = String(next)
  if (next !== props.value) emit('change', next)
}
const buttonClass = 'flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-line bg-panel font-bold hover:bg-bg disabled:opacity-50'
</script>

<template>
  <div>
    <label :for="inputId" class="block text-xs text-muted">{{ label }}</label>
    <div class="flex items-center gap-1">
      <button type="button" :class="buttonClass" :aria-label="t('clocks.fewerSegments')" :disabled="value <= MIN_SEGMENTS" :data-testid="`${testid}-less`" @click="emit('change', clampSegments(value - 1))">{{ minus }}</button>
      <input
        :id="inputId"
        :value="value"
        type="number"
        inputmode="numeric"
        :min="MIN_SEGMENTS"
        :max="MAX_SEGMENTS"
        step="1"
        autocomplete="off"
        class="min-h-11 w-14 appearance-none rounded-lg border border-line bg-bg text-center tabular-nums [-moz-appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        :data-testid="testid"
        @change="commit"
      >
      <button type="button" :class="buttonClass" :aria-label="t('clocks.moreSegments')" :disabled="value >= MAX_SEGMENTS" :data-testid="`${testid}-more`" @click="emit('change', clampSegments(value + 1))">{{ plus }}</button>
    </div>
  </div>
</template>
