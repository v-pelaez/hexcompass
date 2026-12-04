<script setup lang="ts">
import type { ToolAudience } from '~/utils/plannedTools'

defineProps<{ audience: ToolAudience }>()

const { t } = useI18n()
</script>

<template>
  <span class="inline-flex items-center gap-1 rounded-full border border-line bg-soft px-2 py-0.5 text-xs font-medium text-muted" :data-audience="audience">
    <AppIcon :name="audience" :size="12" />
    {{ t(`audience.${audience}`) }}
  </span>
</template>
