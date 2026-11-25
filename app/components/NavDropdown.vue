<script setup lang="ts">
import type { PlannedTool } from '~/utils/plannedTools'

defineProps<{ label: string, tools: readonly PlannedTool[] }>()

const open = ref(false)
const root = ref<HTMLElement | null>(null)

function onDocumentClick(event: MouseEvent) {
  if (root.value && !root.value.contains(event.target as Node)) open.value = false
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') open.value = false
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div ref="root" class="relative">
    <button
      type="button"
      class="flex items-center gap-1 rounded-lg px-3 py-2 hover:bg-panel"
      :aria-expanded="open"
      @click="open = !open"
    >
      {{ label }}
      <svg viewBox="0 0 20 20" class="size-4" aria-hidden="true"><path d="m5 8 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" /></svg>
    </button>
    <div v-if="open" class="absolute left-0 top-full z-30 mt-2 w-80 rounded-xl border border-line bg-raised p-2 shadow-lg">
      <PlannedToolList :tools="tools" show-description />
    </div>
  </div>
</template>
