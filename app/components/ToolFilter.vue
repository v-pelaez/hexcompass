<script setup lang="ts">
import type { ToolFilterValue } from '~/utils/plannedTools'

defineProps<{
  // Number of tools for each filter
  counts: Record<ToolFilterValue, number>
}>()

// Active filter; not saved: the home page always starts on "All"
const model = defineModel<ToolFilterValue>({ required: true })

const { t } = useI18n()

const options: ToolFilterValue[] = ['all', 'players', 'gms']
</script>

<template>
  <div
    class="grid grid-cols-3 gap-1 rounded-xl border border-line bg-sunken p-1 sm:inline-flex"
    role="group"
    :aria-label="t('home.allTools')"
  >
    <button
      v-for="option in options"
      :key="option"
      type="button"
      class="inline-flex min-h-10 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1.5 text-xs transition-colors sm:gap-1.5 sm:px-3 sm:text-sm"
      :class="model === option ? 'bg-raised font-semibold text-fg shadow-sm' : 'font-medium text-muted hover:text-fg'"
      :aria-pressed="model === option"
      :data-filter="option"
      @click="model = option"
    >
      {{ t(`home.filter.${option}`) }}
      <span class="tabular-nums text-[11px] text-accent-ink opacity-90 sm:text-xs">{{ counts[option] }}</span>
    </button>
  </div>
</template>
