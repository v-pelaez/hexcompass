<script setup lang="ts">
import { groupToolsByCategory, toolsFor, type ToolFilterValue } from '~/utils/plannedTools'

// Filter chips and tools by category, as shown in the tools menu
const { t } = useI18n()

const filter = ref<ToolFilterValue>('all')
const counts: Record<ToolFilterValue, number> = {
  all: toolsFor('all').length,
  players: toolsFor('players').length,
  gms: toolsFor('gms').length,
}
const groups = computed(() => groupToolsByCategory(toolsFor(filter.value)))
</script>

<template>
  <div>
    <ToolFilter v-model="filter" :counts="counts" />
    <div data-testid="tool-menu-list">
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
