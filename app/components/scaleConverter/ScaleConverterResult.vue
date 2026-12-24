<script setup lang="ts">
import type { DistanceUnit } from '~~/types'

defineProps<{
  conversions: { unit: DistanceUnit, value: number }[] | null
  distance: number | null
  cells: number | null
  gridUnit: DistanceUnit
}>()
const { t, locale } = useI18n()
const fmt = (value: number) => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 4 }).format(value)
</script>

<template>
  <div aria-live="polite" data-testid="result-card">
    <h2 class="mb-1 font-semibold flex items-center gap-2"><AppIcon name="scale" :size="18" class="shrink-0 text-accent-ink" />{{ t('scaleConverter.unitTitle') }}</h2>
    <p v-if="!conversions" class="text-muted" data-testid="result-empty">{{ t('converter.invalid') }}</p>
    <dl v-else class="grid grid-cols-2 gap-2">
      <div v-for="item in conversions" :key="item.unit">
        <dt class="text-sm text-muted">{{ t(`converter.units.${item.unit}`) }}</dt>
        <dd class="font-display tabular-nums text-xl font-semibold" :data-testid="`out-${item.unit}`">{{ fmt(item.value) }}</dd>
      </div>
    </dl>
    <h2 class="mb-1 mt-4 font-semibold flex items-center gap-2"><AppIcon name="map" :size="18" class="shrink-0 text-accent-ink" />{{ t('scaleConverter.gridTitle') }}</h2>
    <dl class="grid grid-cols-2 gap-2">
      <div>
        <dt class="text-sm text-muted">{{ t('converter.cellsToDistance', { unit: t(`converter.units.${gridUnit}`) }) }}</dt>
        <dd class="font-display tabular-nums text-xl font-semibold" data-testid="cells-distance">{{ distance === null ? t('converter.dash') : fmt(distance) }}</dd>
      </div>
      <div>
        <dt class="text-sm text-muted">{{ t('converter.distanceToCells') }}</dt>
        <dd class="font-display tabular-nums text-xl font-semibold" data-testid="distance-cells">{{ cells === null ? t('converter.dash') : fmt(cells) }}</dd>
      </div>
    </dl>
  </div>
</template>
