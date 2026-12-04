<script setup lang="ts">
import { NuxtLink } from '#components'
import { plannedToolPath, toolsFor, type ToolFilterValue } from '~/utils/plannedTools'

// Chips de filtro y lista de herramientas: lo comparten el desplegable y la hoja del menú
defineProps<{ columns?: 'one' | 'two' }>()

const { t, locale } = useI18n()
const filter = ref<ToolFilterValue>('all')
const counts: Record<ToolFilterValue, number> = {
  all: toolsFor('all').length,
  players: toolsFor('players').length,
  gms: toolsFor('gms').length,
}
const visible = computed(() => toolsFor(filter.value))
</script>

<template>
  <div>
    <ToolFilter v-model="filter" :counts="counts" />
    <ul class="mt-3 grid gap-1" :class="columns === 'two' ? 'grid-cols-2' : 'grid-cols-1 md:grid-cols-2'" data-testid="tool-menu-list">
      <li v-for="item in visible" :key="item.id" :data-tool="item.id">
        <component
          :is="item.available && plannedToolPath(item, locale) ? NuxtLink : 'div'"
          :to="item.available ? plannedToolPath(item, locale) : undefined"
          class="flex min-h-11 items-center gap-3 rounded-lg px-2 py-1.5"
          :class="item.available ? 'hover:bg-panel' : 'opacity-70'"
        >
          <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-soft text-accent">
            <AppIcon :name="item.icon" :size="18" />
          </span>
          <span class="flex min-w-0 flex-1 flex-col items-start gap-0.5">
            <span class="font-medium">{{ t(item.nameKey) }}</span>
            <span class="flex flex-wrap items-center gap-1">
              <AudienceBadge :audience="item.audience" />
              <span v-if="!item.available" class="rounded-full border border-line bg-soft px-2 py-0.5 text-xs text-muted" data-testid="soon-chip">{{ t('tools.soon') }}</span>
            </span>
          </span>
        </component>
      </li>
    </ul>
  </div>
</template>
