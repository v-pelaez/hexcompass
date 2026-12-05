<script setup lang="ts">
const { t } = useI18n()
const route = useRoute()

const open = ref(false)
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)

function onDocumentClick(event: MouseEvent) {
  if (root.value && !root.value.contains(event.target as Node)) open.value = false
}
// Escape closes and returns focus to the button, so keyboard users do not lose their place
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    open.value = false
    trigger.value?.focus()
  }
}

watch(() => route.fullPath, () => { open.value = false })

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
      ref="trigger"
      type="button"
      class="flex min-h-11 items-center gap-2 rounded-lg px-3 hover:bg-panel lg:min-h-9"
      aria-haspopup="true"
      :aria-expanded="open"
      data-testid="tools-trigger"
      @click="open = !open"
    >
      <AppIcon name="tools" :size="18" />
      {{ t('nav.tools') }}
      <AppIcon name="chevron-down" :size="16" />
    </button>
    <div v-if="open" class="absolute left-0 top-full z-30 mt-2 w-[640px] max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-raised p-3 shadow-lg" data-testid="tools-panel">
      <ToolMenuList columns="two" />
    </div>
  </div>
</template>
