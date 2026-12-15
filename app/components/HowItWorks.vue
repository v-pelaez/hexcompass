<script setup lang="ts">
import { howItWorksKey } from '~/utils/storageKeys'

const props = defineProps<{
  // Each tool remembers its own open or closed state
  toolId: string
}>()

const { t } = useI18n()

// Collapsed on the server and on a first visit; the saved choice is applied after mount
const open = ref(false)

onMounted(() => {
  try {
    if (window.localStorage.getItem(howItWorksKey(props.toolId)) === 'open') open.value = true
  }
  catch {
    // Storage is blocked: the card stays collapsed
  }
})

function onToggle(event: Event) {
  open.value = (event.target as HTMLDetailsElement).open
  try {
    window.localStorage.setItem(howItWorksKey(props.toolId), open.value ? 'open' : 'closed')
  }
  catch {
    // Storage is blocked or full: the choice lasts only for this visit
  }
}
</script>

<template>
  <details :open="open" class="mb-4 rounded-xl border border-line bg-soft px-3.5 py-1 text-sm" @toggle="onToggle">
    <summary class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold [&::-webkit-details-marker]:hidden">
      <span class="flex items-center gap-2">
        <AppIcon name="book-open" :size="18" class="shrink-0 text-accent-ink" />{{ t('help.howItWorks') }}
      </span>
      <span class="flex items-center gap-1.5 text-right text-xs font-normal text-muted">
        {{ open ? t('help.howItWorksOpenHint') : t('help.howItWorksClosedHint') }}
        <AppIcon name="chevron-down" :size="16" class="shrink-0 transition-transform motion-reduce:transition-none" :class="open ? 'rotate-180' : ''" />
      </span>
    </summary>
    <div class="pb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
      <slot />
    </div>
  </details>
</template>
