<script setup lang="ts">
import { usePinnedTools } from '~/composables/usePinnedTools'
import { groupToolsByCategory, plannedTools, toolsFor, type ToolFilterValue } from '~/utils/plannedTools'

// Filter chips, pinned tools and tools by category, as shown in the tools menu
const { t } = useI18n()
const pins = usePinnedTools()

const filter = ref<ToolFilterValue>('all')
const counts: Record<ToolFilterValue, number> = {
  all: toolsFor('all').length,
  players: toolsFor('players').length,
  gms: toolsFor('gms').length,
}
// Pinned tools ignore the filter and also stay in their category
const pinnedItems = computed(() => pins.pinned.value.flatMap(id => plannedTools.filter(item => item.id === id)))
const groups = computed(() => groupToolsByCategory(toolsFor(filter.value)))

const root = ref<HTMLElement | null>(null)

// Unpinning removes the row that had the focus: move it to the nearest toggle
async function onUnpinned(toolId: string, index: number) {
  await nextTick()
  const toggles = root.value?.querySelectorAll<HTMLElement>('[data-group="pinned"] [data-testid="pin-toggle"]')
  const next = toggles?.[index]
    ?? toggles?.[index - 1]
    ?? root.value?.querySelector<HTMLElement>(`[data-tool="${toolId}"] [data-testid="pin-toggle"]`)
    ?? root.value?.querySelector<HTMLElement>('[data-filter][aria-pressed="true"]')
  next?.focus()
}
</script>

<template>
  <div ref="root">
    <ToolFilter v-model="filter" :counts="counts" />
    <div data-testid="tool-menu-list">
      <section v-if="pinnedItems.length" data-group="pinned" aria-labelledby="tool-menu-pinned">
        <h3 id="tool-menu-pinned" class="mb-1 mt-4 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-accent-ink">
          <AppIcon name="pin" :size="14" />
          {{ t('pins.menuGroup') }}
        </h3>
        <ul class="grid gap-1">
          <ToolMenuRow v-for="(item, index) in pinnedItems" :key="item.id" :tool="item" compact @unpinned="onUnpinned(item.id, index)" />
        </ul>
      </section>
      <section v-for="group in groups" :key="group.category" :data-group="group.category" :aria-labelledby="`tool-menu-${group.category}`">
        <h3 :id="`tool-menu-${group.category}`" class="mb-1 mt-4 text-xs font-bold uppercase tracking-wide text-accent-ink">
          {{ t(`categories.${group.category}.name`) }}
        </h3>
        <ul class="grid gap-1">
          <ToolMenuRow v-for="item in group.tools" :key="item.id" :tool="item" />
        </ul>
      </section>
    </div>
  </div>
</template>
