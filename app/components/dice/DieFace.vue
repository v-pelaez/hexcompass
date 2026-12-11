<script setup lang="ts">
const props = defineProps<{ sides: number, value: number, kept: boolean }>()
const { t } = useI18n()

// Silhouettes in a 60x60 box; any other die (d100, d3, d7...) is a circle
const POLYGONS: Record<number, string> = {
  4: '30,6 55,50 5,50',
  8: '30,4 55,30 30,56 5,30',
  10: '30,4 54,26 30,56 6,26',
  12: '30,5 54,22 45,52 15,52 6,22',
  20: '30,4 53,17 53,43 30,56 7,43 7,17',
}

type DieState = 'normal' | 'max' | 'min' | 'dropped'

const state = computed<DieState>(() => {
  if (!props.kept) return 'dropped'
  if (props.sides > 1 && props.value === props.sides) return 'max'
  if (props.sides > 1 && props.value === 1) return 'min'
  return 'normal'
})

// Full class names so Tailwind can find them
const STYLES: Record<DieState, { shape: string, text: string }> = {
  normal: { shape: 'stroke-line stroke-[2.2]', text: 'text-fg' },
  max: { shape: 'stroke-band-1 stroke-[3]', text: 'text-band-1' },
  min: { shape: 'stroke-band-4 stroke-[3]', text: 'text-band-4' },
  dropped: { shape: 'stroke-line stroke-[2.2]', text: 'text-fg line-through' },
}

const stateLabel = computed(() => {
  if (state.value === 'max') return t('dice.critical')
  if (state.value === 'min') return t('dice.fumble')
  if (state.value === 'dropped') return t('dice.dropped')
  return undefined
})
const description = computed(() => [t('dice.die', { sides: props.sides, value: props.value }), stateLabel.value].filter(Boolean).join(', '))
const shapeClass = computed(() => `fill-raised ${STYLES[state.value].shape}`)
</script>

<template>
  <span class="inline-flex flex-col items-center gap-0.5" :class="{ 'opacity-50': state === 'dropped' }" :title="stateLabel" :data-state="state">
    <svg viewBox="0 0 60 60" class="size-13.5" aria-hidden="true">
      <rect v-if="sides === 6" :class="shapeClass" x="8" y="8" width="44" height="44" rx="8" />
      <polygon v-else-if="POLYGONS[sides]" :class="shapeClass" :points="POLYGONS[sides]" />
      <circle v-else :class="shapeClass" cx="30" cy="30" r="24" />
      <polyline v-if="sides === 20" class="fill-none stroke-line stroke-1" points="30,4 30,17 53,43 7,43 30,17" />
      <text x="30" :y="sides === 4 ? 36 : 30" text-anchor="middle" dominant-baseline="central" class="fill-current text-lg font-extrabold" :class="STYLES[state].text">{{ value }}</text>
    </svg>
    <span class="text-xs font-semibold" :class="state === 'max' || state === 'min' ? STYLES[state].text : 'text-muted'" aria-hidden="true">{{ `d${sides}` }}</span>
    <span class="sr-only">{{ description }}</span>
  </span>
</template>
