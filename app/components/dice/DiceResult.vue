<script setup lang="ts">
import type { HistoryEntry } from './diceState'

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
    <p class="text-5xl font-bold" data-testid="total">{{ entry.total }}</p>
    <ul class="mt-3 space-y-1 text-sm" :aria-label="t('dice.detail')">
      <li v-for="(item, index) in entry.terms" :key="index">
        <span class="text-muted">{{ `${item.term.sign === -1 ? '−' : '+'} ${label(item)}:` }}</span>
        <template v-if="item.term.kind === 'dice'">
          <span v-for="(die, i) in item.dice" :key="i" class="ml-1.5 inline-block rounded border border-line px-1.5" :class="die.kept ? 'font-semibold' : 'text-muted line-through'" data-testid="die">
            {{ die.value }}<span v-if="!die.kept" class="sr-only"> ({{ t('dice.dropped') }})</span>
          </span>
        </template>
        <span v-else class="ml-1.5">{{ item.term.value }}</span>
        <span class="ml-1.5 text-muted">{{ `= ${item.subtotal}` }}</span>
      </li>
    </ul>
  </div>
</template>
