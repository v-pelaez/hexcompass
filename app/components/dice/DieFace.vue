<script setup lang="ts">
import DieSilhouette from './DieSilhouette.vue'

const props = defineProps<{ sides: number, value: number, kept: boolean }>()
const { t } = useI18n()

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
    <DieSilhouette :sides="sides" :shape-class="shapeClass" detail-class="stroke-line stroke-1" class="size-13.5">
      <text x="30" :y="sides === 4 ? 36 : 30" text-anchor="middle" dominant-baseline="central" class="fill-current text-lg font-extrabold" :class="STYLES[state].text">{{ value }}</text>
    </DieSilhouette>
    <span class="text-xs font-semibold" :class="state === 'max' || state === 'min' ? STYLES[state].text : 'text-muted'" aria-hidden="true">{{ `d${sides}` }}</span>
    <span class="sr-only">{{ description }}</span>
  </span>
</template>
