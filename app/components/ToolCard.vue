<script setup lang="ts">
import { NuxtLink } from '#components'
import { MAX_PINNED_TOOLS, usePinnedTools } from '~/composables/usePinnedTools'
import { plannedToolPath, type PlannedTool } from '~/utils/plannedTools'

const props = defineProps<{ tool: PlannedTool }>()

const { t, locale } = useI18n()
const pins = usePinnedTools()

// It is only a link if the tool is available and has a route in this language
const path = computed(() => (props.tool.available ? plannedToolPath(props.tool, locale.value) : undefined))

const pinned = computed(() => pins.isPinned(props.tool.id))
const refused = ref(false)
// The message goes away as soon as there is room again
const limitReached = computed(() => refused.value && !pinned.value && pins.pinned.value.length >= MAX_PINNED_TOOLS)

function togglePinned() {
  pins.toggle(props.tool.id)
  refused.value = !pinned.value && pins.pinned.value.length >= MAX_PINNED_TOOLS
}
</script>

<template>
  <div class="relative flex flex-col" :data-tool="tool.id">
    <component
      :is="path ? NuxtLink : 'div'"
      :to="path"
      class="group flex flex-1 gap-4 rounded-2xl border border-line bg-panel p-4 lg:flex-col"
      :class="path ? 'hover:border-accent' : ''"
    >
      <span class="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-soft text-accent">
        <AppIcon :name="tool.icon" :size="22" />
      </span>
      <span class="flex min-w-0 flex-1 flex-col gap-1" :class="tool.available ? 'pr-12 lg:pr-0' : ''">
        <span class="font-semibold">{{ t(tool.nameKey) }}</span>
        <span class="text-sm text-muted">{{ t(tool.descriptionKey) }}</span>
        <span class="mt-1 flex flex-wrap items-center gap-2">
          <AudienceBadge :audience="tool.audience" />
          <span v-if="!tool.available" class="rounded-full border border-line bg-soft px-2 py-0.5 text-xs text-muted" data-testid="soon-chip">{{ t('tools.comingSoon') }}</span>
        </span>
      </span>
    </component>
    <!-- A sibling of the link, not a child, so that pinning never navigates -->
    <button
      v-if="tool.available"
      type="button"
      class="absolute right-2 top-2 flex size-11 items-center justify-center rounded-lg border"
      :class="pinned ? 'border-accent bg-soft text-accent-ink' : 'border-line bg-raised text-muted hover:text-fg'"
      :aria-pressed="pinned"
      :aria-label="t(pinned ? 'pins.unpin' : 'pins.pin', { name: t(tool.nameKey) })"
      data-testid="pin-toggle"
      @click="togglePinned"
    >
      <AppIcon :name="pinned ? 'pin-off' : 'pin'" :size="18" />
    </button>
    <p role="status" class="text-sm text-danger" :class="limitReached ? 'mt-2' : ''" data-testid="pin-limit">
      <template v-if="limitReached">{{ t('pins.limit', { max: MAX_PINNED_TOOLS }) }}</template>
    </p>
  </div>
</template>
