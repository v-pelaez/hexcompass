<script setup lang="ts">
import type { HistoryEntry } from './diceState'
import DieFace from './DieFace.vue'

defineProps<{ entry: HistoryEntry }>()
const { t } = useI18n()

function label(item: HistoryEntry['terms'][number]): string {
  const { term } = item
  if (term.kind === 'constant') return String(term.value)
  return `${term.count}d${term.sides}${term.keep ? `k${term.keep.mode}${term.keep.count}` : ''}`
}
</script>

<template>
  <div>
    <p class="text-sm text-muted">{{ entry.notation }}</p>
    <p class="font-display tabular-nums text-5xl font-bold" data-testid="total">{{ entry.total }}</p>
    <ul class="mt-3 space-y-2 text-sm" :aria-label="t('dice.detail')">
      <li v-for="(item, index) in entry.terms" :key="index" class="flex flex-wrap items-center gap-2">
        <span class="text-muted">{{ `${item.term.sign === -1 ? '−' : '+'} ${label(item)}:` }}</span>
        <template v-if="item.term.kind === 'dice'">
          <DieFace v-for="(die, i) in item.dice" :key="i" :sides="item.term.sides" :value="die.value" :kept="die.kept" class="die-tumble" data-testid="die" />
        </template>
        <span v-else>{{ item.term.value }}</span>
        <span class="text-muted tabular-nums">{{ `= ${item.subtotal}` }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .die-tumble {
    animation: die-tumble 0.3s ease-out;
  }
}

@keyframes die-tumble {
  0% { transform: scale(0.75) rotate(-18deg); }
  60% { transform: scale(1.08) rotate(6deg); }
  100% { transform: scale(1) rotate(0deg); }
}
</style>
