<script setup lang="ts">
import { plannedToolPath, type PlannedTool } from '~/utils/plannedTools'

defineProps<{
  tools: readonly PlannedTool[]
  // Muestra la descripción de una línea bajo el nombre
  showDescription?: boolean
  // Etiqueta corta ("Soon") o larga ("Coming soon")
  longChip?: boolean
}>()

const { t, locale } = useI18n()
</script>

<template>
  <ul class="space-y-1">
    <li v-for="item in tools" :key="item.id" class="flex items-start justify-between gap-3 rounded-lg px-2 py-2" :data-tool="item.id">
      <div>
        <NuxtLink v-if="item.available && plannedToolPath(item, locale)" :to="plannedToolPath(item, locale)" class="font-medium text-accent underline">{{ t(item.nameKey) }}</NuxtLink>
        <p v-else class="font-medium">{{ t(item.nameKey) }}</p>
        <p v-if="showDescription" class="text-sm text-muted">{{ t(item.descriptionKey) }}</p>
      </div>
      <span v-if="!item.available" class="mt-0.5 shrink-0 rounded-full border border-line bg-panel px-2 py-0.5 text-xs text-muted" data-testid="soon-chip">
        {{ longChip ? t('tools.comingSoon') : t('tools.soon') }}
      </span>
    </li>
  </ul>
</template>
