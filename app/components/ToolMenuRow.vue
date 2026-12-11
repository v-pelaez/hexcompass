<script setup lang="ts">
import { NuxtLink } from '#components'
import { MAX_PINNED_TOOLS, usePinnedTools } from '~/composables/usePinnedTools'
import { plannedToolPath, type PlannedTool } from '~/utils/plannedTools'

// One tool of the tools menu: its link and, next to it, its pin toggle
const props = defineProps<{ tool: PlannedTool, compact?: boolean }>()
const emit = defineEmits<{ unpinned: [] }>()

const { t, locale } = useI18n()
const pins = usePinnedTools()

const path = computed(() => (props.tool.available ? plannedToolPath(props.tool, locale.value) : undefined))

const pinned = computed(() => pins.isPinned(props.tool.id))
const refused = ref(false)
// The message goes away as soon as there is room again
const limitReached = computed(() => refused.value && !pinned.value && pins.pinned.value.length >= MAX_PINNED_TOOLS)

function togglePinned() {
  const wasPinned = pinned.value
  pins.toggle(props.tool.id)
  refused.value = !pinned.value && pins.pinned.value.length >= MAX_PINNED_TOOLS
  if (wasPinned) emit('unpinned')
}
</script>

<template>
  <li :data-tool="tool.id">
    <div class="flex items-center gap-1">
      <component
        :is="path ? NuxtLink : 'div'"
        :to="path"
        class="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5"
        :class="path ? 'hover:bg-panel' : 'opacity-70'"
      >
        <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-soft text-accent">
          <AppIcon :name="tool.icon" :size="18" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col items-start gap-0.5">
          <span class="text-sm font-medium">{{ t(tool.nameKey) }}</span>
          <span v-if="!compact" class="flex flex-wrap items-center gap-1">
            <AudienceBadge :audience="tool.audience" />
            <span v-if="!tool.available" class="rounded-full border border-line bg-soft px-2 py-0.5 text-xs text-muted" data-testid="soon-chip">{{ t('tools.soon') }}</span>
          </span>
        </span>
      </component>
      <!-- A sibling of the link, not a child, so that pinning never navigates -->
      <button
        v-if="tool.available"
        type="button"
        class="flex size-11 shrink-0 items-center justify-center rounded-lg border"
        :class="pinned ? 'border-accent bg-soft text-accent-ink' : 'border-line bg-raised text-muted hover:text-fg'"
        :aria-pressed="pinned"
        :aria-label="t(pinned ? 'pins.unpin' : 'pins.pin', { name: t(tool.nameKey) })"
        data-testid="pin-toggle"
        @click="togglePinned"
      >
        <AppIcon :name="pinned ? 'pin-off' : 'pin'" :size="16" />
      </button>
    </div>
    <p role="status" class="text-sm text-danger" :class="limitReached ? 'mt-1 px-2' : ''" data-testid="pin-limit">
      <template v-if="limitReached">{{ t('pins.limit', { max: MAX_PINNED_TOOLS }) }}</template>
    </p>
  </li>
</template>
