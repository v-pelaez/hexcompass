<script setup lang="ts">
import type { EncounterResult } from '~~/core/encounter'

const props = defineProps<{
  result: EncounterResult
  // Etiquetas localizadas por id de dificultad
  labels: Record<string, string>
}>()
const { t, n } = useI18n()

const label = (id: string) => props.labels[id] ?? id
// Progreso hacia el siguiente umbral (de 0 al umbral, o 100 si ya no hay siguiente)
const progress = computed(() => {
  const { thresholds, adjustedXp, next } = props.result
  if (!next) return 100
  const target = thresholds.find(item => item.id === next.id)?.value ?? 0
  return target > 0 ? Math.min(100, Math.round((adjustedXp / target) * 100)) : 0
})
</script>

<template>
  <div>
    <p v-if="result.status === 'none'" class="text-muted" data-testid="encounter-none">{{ t('encounter.none') }}</p>
    <template v-else>
      <p class="text-sm text-muted">{{ t('encounter.difficulty') }}</p>
      <p class="text-3xl font-bold" data-testid="band">
        <template v-if="result.band">{{ label(result.band) }}</template>
        <template v-else>{{ t('encounter.belowLowest') }}</template>
      </p>
      <p v-if="result.aboveHighest" class="text-sm" data-testid="above">{{ t('encounter.aboveHighest') }}</p>
      <div v-if="result.next" class="mt-3">
        <div
          role="progressbar"
          :aria-valuenow="progress"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-label="t('encounter.progress', { band: label(result.next.id) })"
          class="h-2 overflow-hidden rounded border border-line bg-raised"
        >
          <div class="h-full bg-accent" :style="{ width: `${progress}%` }" />
        </div>
        <p class="mt-1 text-sm" data-testid="next">{{ t('encounter.toNext', { xp: n(result.next.xpNeeded), band: label(result.next.id) }) }}</p>
      </div>
    </template>

    <dl class="mt-4 space-y-1 text-sm">
      <div class="flex justify-between gap-3">
        <dt class="text-muted">{{ t('encounter.totalXp') }}</dt>
        <dd data-testid="total-xp">{{ n(result.totalXp) }}</dd>
      </div>
      <div v-if="result.model === 'xp-thresholds-multiplier'" class="flex justify-between gap-3">
        <dt class="text-muted">{{ t('encounter.multiplier') }}</dt>
        <dd data-testid="multiplier">{{ `×${result.multiplier}` }}</dd>
      </div>
      <div v-if="result.model === 'xp-thresholds-multiplier'" class="flex justify-between gap-3">
        <dt class="text-muted">{{ t('encounter.adjustedXp') }}</dt>
        <dd data-testid="adjusted-xp">{{ n(result.adjustedXp) }}</dd>
      </div>
    </dl>

    <h3 class="mt-4 text-sm font-semibold flex items-center gap-2"><AppIcon name="gauge" :size="18" class="shrink-0 text-accent-ink" />{{ result.model === 'xp-thresholds-multiplier' ? t('encounter.thresholds') : t('encounter.budgets') }}</h3>
    <ul class="mt-1 space-y-1 text-sm" data-testid="thresholds">
      <li v-for="item in result.thresholds" :key="item.id" class="flex justify-between gap-3" :class="{ 'font-semibold': item.id === result.band }">
        <span>{{ label(item.id) }}</span>
        <span>{{ n(item.value) }}</span>
      </li>
    </ul>
  </div>
</template>
