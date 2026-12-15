<script setup lang="ts">
import { cellsToDistance, convertDistance, distanceToCells } from '~~/core/units'
import type { DistanceUnit } from '~~/types'
import { defaultScaleState, GRID_PRESETS, parseAmount, scaleStateSchema, UNITS } from './scaleConverterState'

const { t } = useI18n()
const state = useToolState('scaleConverter', undefined, {
  defaults: defaultScaleState,
  schema: scaleStateSchema,
  label: t('converter.stateLabel'),
})
const data = state.data

const value = computed(() => parseAmount(data.value.value))
const gridSize = computed(() => {
  const size = parseAmount(data.value.gridSize)
  return size !== undefined && size > 0 ? size : undefined
})
const cellsValue = computed(() => parseAmount(data.value.cells))
const distanceValue = computed(() => parseAmount(data.value.distance))

const valueError = computed(() => (value.value === undefined ? t('converter.errors.value') : ''))
const gridError = computed(() => (gridSize.value === undefined ? t('converter.errors.grid') : ''))
const cellsError = computed(() => (cellsValue.value === undefined ? t('converter.errors.cells') : ''))
const distanceError = computed(() => (distanceValue.value === undefined ? t('converter.errors.value') : ''))

const conversions = computed(() => {
  if (value.value === undefined) return null
  return UNITS.filter(unit => unit !== data.value.unit)
    .map(unit => ({ unit, value: convertDistance(value.value!, data.value.unit, unit) }))
})
const grid = computed(() => (gridSize.value === undefined ? null : { size: gridSize.value, unit: data.value.gridUnit }))
const distance = computed(() => (grid.value && cellsValue.value !== undefined ? cellsToDistance(cellsValue.value, grid.value) : null))
const cells = computed(() => (grid.value && distanceValue.value !== undefined ? distanceToCells(distanceValue.value, data.value.distanceUnit, grid.value) : null))

function setPreset(id: string) {
  data.value.preset = id
  const preset = GRID_PRESETS.find(item => item.id === id)
  if (preset) {
    data.value.gridSize = preset.size
    data.value.gridUnit = preset.unit
  }
}
function setGrid(key: 'gridSize' | 'gridUnit', input: string) {
  if (key === 'gridSize') data.value.gridSize = input
  else data.value.gridUnit = input as DistanceUnit
  data.value.preset = 'custom'
}

const inputClass = 'min-h-11 w-full rounded-lg border border-line bg-raised px-3'
// Tall enough for a help button, so inputs stay aligned across columns with and without one
const labelRowClass = 'mb-1 flex min-h-7 items-center gap-1'
const labelClass = 'text-sm text-muted'
</script>

<template>
  <ToolPage
    :title="t('tools.scaleConverter.name')"
    :lead="t('tools.scaleConverter.description')"
    audience-key="audience.both"
    tool-id="scaleConverter"
    :import-error="state.importError.value"
    :reset-label="t('converter.stateLabel')"
    @export="state.exportJson"
    @import="state.importJson"
    @reset="state.reset"
    @dismiss-import-error="state.dismissImportError"
  >
    <template #result>
      <ScaleConverterResult :conversions="conversions" :distance="distance" :cells="cells" :grid-unit="data.gridUnit" />
    </template>

    <HowItWorks tool-id="scaleConverter">
      <p>{{ t('scaleConverter.how') }}</p>
    </HowItWorks>

    <form novalidate @submit.prevent>
      <ToolSection :title="t('scaleConverter.unitTitle')" :subtitle="t('scaleConverter.unitSubtitle')" :step="1" data-testid="unit-section">
        <GuideHint>{{ t('scaleConverter.hintUnit') }}</GuideHint>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label for="conv-value" :class="[labelRowClass, labelClass]">{{ t('converter.value') }}</label>
            <input
              id="conv-value"
              v-model="data.value"
              type="text"
              inputmode="decimal"
              autocomplete="off"
              :aria-invalid="valueError ? 'true' : undefined"
              :aria-describedby="valueError ? 'conv-value-error' : undefined"
              :class="inputClass"
              data-testid="value"
            >
            <p v-if="valueError" id="conv-value-error" role="alert" class="text-sm text-danger flex items-start gap-1.5" data-testid="value-error"><AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ valueError }}</p>
          </div>
          <div>
            <label for="conv-unit" :class="[labelRowClass, labelClass]">{{ t('converter.unit') }}</label>
            <select id="conv-unit" v-model="data.unit" :class="inputClass" data-testid="unit">
              <option v-for="unit in UNITS" :key="unit" :value="unit">{{ t(`converter.units.${unit}`) }}</option>
            </select>
          </div>
        </div>
      </ToolSection>

      <ToolSection :title="t('scaleConverter.gridTitle')" :subtitle="t('scaleConverter.gridSubtitle')" :step="2" data-testid="grid-section">
        <GuideHint>{{ t('scaleConverter.hintGrid') }}</GuideHint>
        <div class="space-y-3">
          <div class="grid gap-4 sm:grid-cols-3">
            <div>
              <div :class="labelRowClass">
                <label for="conv-preset" :class="labelClass">{{ t('converter.preset') }}</label>
                <HelpTip :label="t('converter.preset')" :text="t('scaleConverter.presetTip')" align="start" data-testid="preset-help" />
              </div>
              <select id="conv-preset" :value="data.preset" :class="inputClass" data-testid="preset" @change="setPreset(($event.target as HTMLSelectElement).value)">
                <option v-for="preset in GRID_PRESETS" :key="preset.id" :value="preset.id">{{ t(`converter.presets.${preset.id}`) }}</option>
                <option value="custom">{{ t('converter.presets.custom') }}</option>
              </select>
            </div>
            <div>
              <label for="conv-grid-size" :class="[labelRowClass, labelClass]">{{ t('converter.gridSize') }}</label>
              <input
                id="conv-grid-size"
                :value="data.gridSize"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                :aria-invalid="gridError ? 'true' : undefined"
                :aria-describedby="gridError ? 'conv-grid-error' : undefined"
                :class="inputClass"
                data-testid="grid-size"
                @input="setGrid('gridSize', ($event.target as HTMLInputElement).value)"
              >
              <p v-if="gridError" id="conv-grid-error" role="alert" class="text-sm text-danger flex items-start gap-1.5" data-testid="grid-error"><AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ gridError }}</p>
            </div>
            <div>
              <label for="conv-grid-unit" :class="[labelRowClass, labelClass]">{{ t('converter.gridUnit') }}</label>
              <select id="conv-grid-unit" :value="data.gridUnit" :class="inputClass" data-testid="grid-unit" @change="setGrid('gridUnit', ($event.target as HTMLSelectElement).value)">
                <option v-for="unit in UNITS" :key="unit" :value="unit">{{ t(`converter.units.${unit}`) }}</option>
              </select>
            </div>
          </div>
          <div class="grid gap-4 sm:grid-cols-3">
            <div>
              <div :class="labelRowClass">
                <label for="conv-cells" :class="labelClass">{{ t('converter.cells') }}</label>
                <HelpTip :label="t('converter.cells')" :text="t('scaleConverter.cellsTip')" align="start" data-testid="cells-help" />
              </div>
              <input
                id="conv-cells"
                v-model="data.cells"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                :aria-invalid="cellsError ? 'true' : undefined"
                :aria-describedby="cellsError ? 'conv-cells-error' : undefined"
                :class="inputClass"
                data-testid="cells"
              >
              <p v-if="cellsError" id="conv-cells-error" role="alert" class="text-sm text-danger flex items-start gap-1.5" data-testid="cells-error"><AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ cellsError }}</p>
            </div>
            <div>
              <label for="conv-distance" :class="[labelRowClass, labelClass]">{{ t('converter.distanceInput') }}</label>
              <input
                id="conv-distance"
                v-model="data.distance"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                :aria-invalid="distanceError ? 'true' : undefined"
                :aria-describedby="distanceError ? 'conv-distance-error' : undefined"
                :class="inputClass"
                data-testid="distance"
              >
              <p v-if="distanceError" id="conv-distance-error" role="alert" class="text-sm text-danger flex items-start gap-1.5" data-testid="distance-error"><AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ distanceError }}</p>
            </div>
            <div>
              <label for="conv-distance-unit" :class="[labelRowClass, labelClass]">{{ t('converter.unit') }}</label>
              <select id="conv-distance-unit" v-model="data.distanceUnit" :class="inputClass" data-testid="distance-unit">
                <option v-for="unit in UNITS" :key="unit" :value="unit">{{ t(`converter.units.${unit}`) }}</option>
              </select>
            </div>
          </div>
        </div>
      </ToolSection>
    </form>
  </ToolPage>
</template>
