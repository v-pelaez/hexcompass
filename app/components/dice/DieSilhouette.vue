<script setup lang="ts">
// The outline of each die, shared by the rolled faces and the quick-dice buttons
defineProps<{ sides: number, shapeClass: string, detailClass: string }>()

// Silhouettes in a 60x60 box; any other die (d100, d3, d7...) is a circle
const POLYGONS: Record<number, string> = {
  4: '30,6 55,50 5,50',
  8: '30,4 55,30 30,56 5,30',
  10: '30,4 54,26 30,56 6,26',
  12: '30,5 54,22 45,52 15,52 6,22',
  20: '30,4 53,17 53,43 30,56 7,43 7,17',
}
</script>

<template>
  <svg viewBox="0 0 60 60" aria-hidden="true">
    <rect v-if="sides === 6" :class="shapeClass" x="8" y="8" width="44" height="44" rx="8" />
    <polygon v-else-if="POLYGONS[sides]" :class="shapeClass" :points="POLYGONS[sides]" />
    <circle v-else :class="shapeClass" cx="30" cy="30" r="24" />
    <polyline v-if="sides === 20" class="fill-none" :class="detailClass" points="30,4 30,17 53,43 7,43 30,17" />
    <slot />
  </svg>
</template>
