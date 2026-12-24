<script setup lang="ts">
import { NuxtLink } from '#components'
import { plannedToolPath, type PlannedTool } from '~/utils/plannedTools'

const props = defineProps<{ tool: PlannedTool }>()

const { t, locale } = useI18n()

// It is only a link if the tool is available and has a route in this language
const path = computed(() => (props.tool.available ? plannedToolPath(props.tool, locale.value) : undefined))
</script>

<template>
  <component
    :is="path ? NuxtLink : 'div'"
    :to="path"
    :data-tool="tool.id"
    class="group flex flex-1 flex-col gap-2.5 rounded-xl border border-line bg-panel p-4"
    :class="path ? 'hover:border-accent hover:bg-raised motion-safe:transition-[transform,border-color,background-color] motion-safe:duration-150 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0' : ''"
  >
    <span class="flex items-start gap-3">
      <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-soft text-accent-ink">
        <AppIcon :name="tool.icon" :size="18" />
      </span>
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="font-display text-[17px] font-semibold leading-snug text-fg">{{ t(tool.nameKey) }}</span>
        <span class="mt-0.5 line-clamp-2 text-sm text-muted" :title="t(tool.descriptionKey)" data-testid="description">{{ t(tool.descriptionKey) }}</span>
      </span>
    </span>
    <span class="mt-auto flex flex-wrap items-center gap-1.5 pt-0.5 text-xs text-muted">
      <span :data-audience="tool.audience">{{ t(`audience.${tool.audience}`) }}</span>
      <span aria-hidden="true" class="font-bold text-accent-ink">·</span>
      <span data-testid="category-tag">{{ t(`categories.${tool.category}.name`) }}</span>
      <span v-if="!tool.available" class="ml-auto rounded-full border border-line bg-soft px-2 py-0.5 text-xs text-muted" data-testid="soon-chip">{{ t('tools.comingSoon') }}</span>
    </span>
  </component>
</template>
