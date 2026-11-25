<script setup lang="ts">
import { clampSegments, createClock, deleteClock, moveClock, MAX_SEGMENTS, MIN_SEGMENTS, type Clock } from '~~/core/clocks'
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

function add(segments: number) {
  const name = t('clocks.defaultName', { number: data.value.clocks.length + 1 })
  data.value.clocks = [...data.value.clocks, createClock(newClockId(), name, clampSegments(segments))]
}
function addCustom() {
  if (customValid.value) add(Number(custom.value))
}
function update(next: Clock) {
  data.value.clocks = data.value.clocks.map(clock => (clock.id === next.id ? next : clock))
}

const buttonClass = 'flex min-h-11 items-center rounded-lg border border-line bg-raised px-4 text-sm font-medium hover:bg-panel'
</script>

<template>
  <ToolPage
    :title="t('tools.progressClocks.name')"
    :lead="t('tools.progressClocks.description')"
    audience-key="nav.gms"
    :import-error="state.importError.value"
    :reset-label="t('clocks.stateLabel')"
    @export="state.exportJson"
    @import="state.importJson"
    @reset="state.reset"
    @dismiss-import-error="state.dismissImportError"
  >
    <div class="space-y-4">
      <fieldset class="flex flex-wrap items-end gap-2">
        <legend class="mb-1 font-semibold">{{ t('clocks.addClock') }}</legend>
        <button v-for="size in PRESETS" :key="size" type="button" :class="buttonClass" :data-testid="`add-${size}`" @click="add(size)">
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
          <button type="submit" :class="buttonClass" :disabled="!customValid" data-testid="add-custom">{{ t('clocks.addCustom') }}</button>
        </form>
      </fieldset>

      <p v-if="data.clocks.length === 0" class="text-muted" data-testid="empty">{{ t('clocks.empty') }}</p>
      <ul v-else class="space-y-3">
        <ClocksClock
          v-for="(clock, index) in data.clocks"
          :key="clock.id"
          :clock="clock"
          :index="index"
          :count="data.clocks.length"
          @update="update"
          @move="data.clocks = moveClock(data.clocks, clock.id, $event)"
          @delete="data.clocks = deleteClock(data.clocks, clock.id)"
        />
      </ul>
    </div>
  </ToolPage>
</template>
