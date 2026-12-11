<script setup lang="ts">
import { MAX_PINNED_TOOLS, usePinnedTools } from '~/composables/usePinnedTools'
import { plannedToolPath, plannedTools } from '~/utils/plannedTools'
import { toolForPath } from '~/utils/toolRoute'

const { t, locale } = useI18n()
const route = useRoute()
const pins = usePinnedTools()

// The tool of the page, known at prerender time; the pins are empty until mounted
const current = computed(() => toolForPath(route.path))

const items = computed(() => pins.pinned.value.flatMap((id) => {
  const tool = plannedTools.find(item => item.id === id)
  const path = tool && plannedToolPath(tool, locale.value)
  return tool && path ? [{ tool, path }] : []
}))

const pinned = computed(() => !!current.value && pins.isPinned(current.value.id))
const refused = ref(false)
// The message goes away as soon as there is room again
const limitReached = computed(() => refused.value && !pinned.value && pins.pinned.value.length >= MAX_PINNED_TOOLS)
watch(() => current.value?.id, () => (refused.value = false))

function togglePinned() {
  if (!current.value) return
  pins.toggle(current.value.id)
  refused.value = !pinned.value && pins.pinned.value.length >= MAX_PINNED_TOOLS
}
</script>

<template>
  <div v-if="items.length > 0 || current" class="border-t border-line bg-panel" data-testid="hotbar">
    <div class="mx-auto flex max-w-6xl items-center gap-2 px-4 py-0.5">
      <!-- The padding keeps the focus outline inside the scrolling area -->
      <nav v-if="items.length > 0" :aria-label="t('pins.hotbarLabel')" class="min-w-0 flex-1 overflow-x-auto p-1 [scrollbar-width:thin]">
        <ul class="flex gap-1.5">
          <li v-for="{ tool, path } in items" :key="tool.id" class="shrink-0">
            <NuxtLink
              :to="path"
              class="flex min-h-11 min-w-11 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm"
              :class="tool.id === current?.id ? 'border-accent bg-accent font-semibold text-on-accent' : 'border-line bg-raised font-medium hover:border-accent'"
              :aria-current="tool.id === current?.id ? 'page' : undefined"
              :data-hotbar-id="tool.id"
            >
              <AppIcon :name="tool.icon" :size="15" :class="tool.id === current?.id ? '' : 'text-accent-ink'" />
              {{ t(tool.nameKey) }}
            </NuxtLink>
          </li>
        </ul>
      </nav>
      <button
        v-if="current"
        type="button"
        class="my-1 ml-auto flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm font-medium"
        :class="pinned ? 'border-accent bg-soft text-accent-ink' : 'border-dashed border-line bg-bg hover:border-accent'"
        :aria-pressed="pinned"
        data-testid="pin-current"
        @click="togglePinned"
      >
        <AppIcon name="pin" :size="15" />
        <span v-if="pinned">{{ t('pins.pinned') }}</span>
        <template v-else>
          <!-- Shorter text on narrow screens, to leave room for the pinned tools -->
          <span class="sm:hidden">{{ t('pins.pinShort') }}</span>
          <span class="hidden sm:inline">{{ t('pins.pinThis') }}</span>
        </template>
      </button>
    </div>
    <p role="status" class="mx-auto max-w-6xl px-4 text-sm text-danger" :class="limitReached ? 'pb-2' : ''" data-testid="pin-limit">
      <template v-if="limitReached">{{ t('pins.limit', { max: MAX_PINNED_TOOLS }) }}</template>
    </p>
  </div>
</template>
