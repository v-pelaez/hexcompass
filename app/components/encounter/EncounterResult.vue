<script setup lang="ts">
import type { EncounterResult } from '~~/core/encounter'
import type { IconName } from '~/utils/icons'

const props = defineProps<{
  result: EncounterResult
  // Etiquetas localizadas por id de dificultad
  labels: Record<string, string>
}>()
const { t, n } = useI18n()

// Icono y color por banda: 2014 (easy..deadly) y 2024 (low..high, reutiliza las bandas 1-3).
// Las clases van escritas enteras para que Tailwind las detecte
interface BandStyle { icon: IconName, text: string, bg: string, border: string }
const band1: BandStyle = { icon: 'circle-check', text: 'text-band-1', bg: 'bg-band-1', border: 'border-band-1' }
const band2: BandStyle = { icon: 'triangle-alert', text: 'text-band-2', bg: 'bg-band-2', border: 'border-band-2' }
const band3: BandStyle = { icon: 'flame', text: 'text-band-3', bg: 'bg-band-3', border: 'border-band-3' }
const band4: BandStyle = { icon: 'skull', text: 'text-band-4', bg: 'bg-band-4', border: 'border-band-4' }
const bandStyles: Record<string, BandStyle> = { easy: band1, medium: band2, hard: band3, deadly: band4, low: band1, moderate: band2, high: band3 }
const style = (id: string | null | undefined) => (id == null ? undefined : bandStyles[id])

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
      <p
        class="inline-flex items-center gap-2.5 text-3xl font-bold"
        :class="style(result.band) ? ['rounded-xl border-2 bg-raised py-1 pr-3.5 pl-2.5', style(result.band)!.text, style(result.band)!.border] : ''"
        data-testid="band"
        :data-band="result.band ?? undefined"
      >
        <AppIcon v-if="style(result.band)" :name="style(result.band)!.icon" :size="28" class="shrink-0" data-testid="band-icon" />
        <span v-if="result.band">{{ label(result.band) }}</span>
        <span v-else>{{ t('encounter.belowLowest') }}</span>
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
          <div class="h-full" :class="style(result.next.id)?.bg ?? 'bg-accent'" :style="{ width: `${progress}%` }" />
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
      <li v-for="item in result.thresholds" :key="item.id" class="flex items-center gap-2" :class="{ 'font-semibold': item.id === result.band }">
        <AppIcon v-if="style(item.id)" :name="style(item.id)!.icon" :size="14" class="shrink-0" :class="style(item.id)!.text" />
        <span>{{ label(item.id) }}</span>
        <span class="ml-auto">{{ n(item.value) }}</span>
      </li>
    </ul>
  </div>
</template>
