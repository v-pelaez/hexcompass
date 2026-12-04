<script setup lang="ts">
import { NuxtLink } from '#components'
import { plannedToolPath, type PlannedTool } from '~/utils/plannedTools'

const props = defineProps<{ tool: PlannedTool }>()

const { t, locale } = useI18n()

// Solo es enlace si la herramienta está disponible y tiene ruta en este idioma
const path = computed(() => (props.tool.available ? plannedToolPath(props.tool, locale.value) : undefined))
</script>

<template>
  <component
    :is="path ? NuxtLink : 'div'"
    :to="path"
    class="group relative flex gap-4 rounded-2xl border border-line bg-panel p-4 lg:flex-col"
    :class="path ? 'hover:border-accent' : ''"
    :data-tool="tool.id"
  >
    <span class="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-soft text-accent">
      <AppIcon :name="tool.icon" :size="22" />
    </span>
    <span class="flex min-w-0 flex-1 flex-col gap-1 pr-6">
      <span class="font-semibold">{{ t(tool.nameKey) }}</span>
      <span class="text-sm text-muted">{{ t(tool.descriptionKey) }}</span>
      <span class="mt-1 flex flex-wrap items-center gap-2">
        <AudienceBadge :audience="tool.audience" />
        <span v-if="!tool.available" class="rounded-full border border-line bg-soft px-2 py-0.5 text-xs text-muted" data-testid="soon-chip">{{ t('tools.comingSoon') }}</span>
      </span>
    </span>
    <AppIcon v-if="path" name="arrow-right" :size="18" class="absolute right-4 top-4 text-muted group-hover:text-accent" />
  </component>
</template>
