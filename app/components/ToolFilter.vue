<script setup lang="ts">
import type { IconName } from '~/utils/icons'
import type { ToolFilterValue } from '~/utils/plannedTools'

defineProps<{
  // Número de herramientas de cada filtro
  counts: Record<ToolFilterValue, number>
}>()

// Filtro activo; no se guarda: la home siempre arranca en "Todas"
const model = defineModel<ToolFilterValue>({ required: true })

const { t } = useI18n()

const options: { value: ToolFilterValue, icon: IconName }[] = [
  { value: 'all', icon: 'tools' },
  { value: 'players', icon: 'players' },
  { value: 'gms', icon: 'gms' },
]
</script>

<template>
  <div class="flex flex-wrap gap-2" role="group" :aria-label="t('home.allTools')">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium"
      :class="model === option.value ? 'border-accent bg-accent text-on-accent' : 'border-line bg-raised'"
      :aria-pressed="model === option.value"
      :data-filter="option.value"
      @click="model = option.value"
    >
      <AppIcon :name="option.icon" :size="16" />
      {{ t(`home.filter.${option.value}`) }}
      <span class="tabular-nums opacity-80">{{ counts[option.value] }}</span>
    </button>
  </div>
</template>
