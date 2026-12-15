<script setup lang="ts">
import { MAX_PINNED_TOOLS, usePinnedTools } from '~/composables/usePinnedTools'
import { plannedToolPath, plannedTools } from '~/utils/plannedTools'
import { toolForPath } from '~/utils/toolRoute'

const { t, locale } = useI18n()
const route = useRoute()
const pins = usePinnedTools()
const guide = useGuide()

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

const editing = ref(false)
const editButton = ref<HTMLButtonElement | null>(null)
const list = ref<HTMLElement | null>(null)
const pinToggle = ref<HTMLButtonElement | null>(null)
const dragFrom = ref<number | null>(null)

async function stopEditing() {
  if (!editing.value) return
  editing.value = false
  dragFrom.value = null
  // The same button is Edit and Done, so it survives the change; focus it for keyboard users
  await nextTick()
  editButton.value?.focus()
}

function toggleEditing() {
  if (editing.value) void stopEditing()
  else editing.value = true
}

// With nothing left to edit the Edit button goes away, so edit mode ends too
watch(() => items.value.length, (length) => {
  if (length === 0) editing.value = false
})

async function moveBy(index: number, step: -1 | 1) {
  pins.move(index, index + step)
  // A button that became disabled (the tool reached an end) loses focus, so move it to the other arrow
  await nextTick()
  const item = list.value?.querySelector<HTMLElement>(`[data-edit-index="${index + step}"]`)
  const first = item?.querySelector<HTMLButtonElement>(`[data-move="${step}"]`)
  const other = item?.querySelector<HTMLButtonElement>(`[data-move="${-step}"]`)
  ;(first && !first.disabled ? first : other)?.focus()
}

async function unpin(id: string, index: number) {
  const wasLast = items.value.length === 1
  pins.toggle(id)
  await nextTick()
  // The last unpin removes the list and the Edit button too: the pin toggle is the stable control left
  if (wasLast) {
    pinToggle.value?.focus()
    return
  }
  // Keep the focus inside the list: the next chip, or the previous one if it was the last
  const rows = list.value?.querySelectorAll<HTMLElement>('[data-edit-index]')
  rows?.[Math.min(index, rows.length - 1)]?.querySelector<HTMLButtonElement>('[data-unpin]')?.focus()
}

function onDragStart(event: DragEvent, index: number) {
  dragFrom.value = index
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    // Firefox needs some data to start a drag
    event.dataTransfer.setData('text/plain', String(index))
  }
}

function onDrop(index: number) {
  if (dragFrom.value !== null && dragFrom.value !== index) pins.move(dragFrom.value, index)
  dragFrom.value = null
}
</script>

<template>
  <div v-if="items.length > 0 || current" class="border-t border-line bg-panel" data-testid="hotbar" @keydown.esc="stopEditing">
    <div class="mx-auto flex max-w-6xl items-center gap-2 px-4 py-0.5">
      <!-- The padding keeps the focus outline inside the scrolling area -->
      <nav v-if="items.length > 0" :aria-label="t('pins.hotbarLabel')" class="min-w-0 flex-1 overflow-x-auto p-1 [scrollbar-width:thin]">
        <ul ref="list" class="flex gap-1.5">
          <li
            v-for="({ tool, path }, index) in items"
            :key="tool.id"
            class="shrink-0"
            :data-edit-index="editing ? index : undefined"
            :draggable="editing"
            @dragstart="editing && onDragStart($event, index)"
            @dragover="editing && $event.preventDefault()"
            @drop.prevent="editing && onDrop(index)"
            @dragend="dragFrom = null"
          >
            <div
              v-if="editing"
              class="flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full border border-dashed border-line bg-raised py-1 pl-3 pr-1 text-sm font-medium sm:cursor-grab"
              :class="dragFrom === index ? 'opacity-50' : ''"
            >
              <AppIcon :name="tool.icon" :size="15" class="text-accent-ink" />
              <!-- Names are hidden on narrow screens to make room for the controls -->
              <span class="hidden sm:inline">{{ t(tool.nameKey) }}</span>
              <button
                type="button"
                class="edit-control"
                :disabled="index === 0"
                :aria-label="t('pins.moveLeft', { name: t(tool.nameKey) })"
                data-move="-1"
                @click="moveBy(index, -1)"
              >
                <AppIcon name="arrow-left" :size="16" />
              </button>
              <button
                type="button"
                class="edit-control"
                :disabled="index === items.length - 1"
                :aria-label="t('pins.moveRight', { name: t(tool.nameKey) })"
                data-move="1"
                @click="moveBy(index, 1)"
              >
                <AppIcon name="arrow-right" :size="16" />
              </button>
              <button
                type="button"
                class="edit-control"
                :aria-label="t('pins.unpin', { name: t(tool.nameKey) })"
                data-unpin
                @click="unpin(tool.id, index)"
              >
                <AppIcon name="x" :size="16" />
              </button>
            </div>
            <NuxtLink
              v-else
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
        v-if="items.length > 0"
        ref="editButton"
        type="button"
        class="my-1 ml-auto flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-bg px-3 text-sm font-medium hover:border-accent"
        :aria-label="editing ? t('pins.done') : t('pins.edit')"
        data-testid="edit-pins"
        @click="toggleEditing"
      >
        <AppIcon :name="editing ? 'check' : 'pencil'" :size="15" />
        <span class="hidden sm:inline">{{ editing ? t('pins.done') : t('pins.editShort') }}</span>
      </button>
      <button
        v-if="current && !editing"
        ref="pinToggle"
        type="button"
        class="my-1 flex flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm font-medium"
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
      <button
        type="button"
        role="switch"
        :aria-checked="guide.active.value"
        :aria-label="t('guide.label')"
        class="my-1 flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-line bg-raised px-2.5 text-[0.8125rem] hover:border-accent"
        :class="items.length > 0 ? '' : 'ml-auto'"
        data-testid="guide-switch"
        @click="guide.toggle"
      >
        <AppIcon name="compass" :size="16" class="shrink-0 text-accent-ink" />
        <span class="hidden min-[752px]:inline">{{ t('guide.label') }}</span>
        <span class="relative h-5 w-[34px] shrink-0 rounded-full" :class="guide.active.value ? 'bg-accent' : 'bg-line'" aria-hidden="true">
          <span class="absolute top-0.5 size-4 rounded-full transition-[left] motion-reduce:transition-none" :class="guide.active.value ? 'left-4 bg-on-accent' : 'left-0.5 bg-white'" />
        </span>
      </button>
    </div>
    <p role="status" class="mx-auto max-w-6xl px-4 text-sm text-danger" :class="limitReached ? 'pb-2' : ''" data-testid="pin-limit">
      <template v-if="limitReached">{{ t('pins.limit', { max: MAX_PINNED_TOOLS }) }}</template>
    </p>
  </div>
</template>

<style scoped>
/* 44px touch target on touch screens, the 32px of the mockup on desktop */
.edit-control {
  display: flex;
  height: 2.75rem;
  width: 2.75rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  border: 1px solid var(--color-line);
}
.edit-control:disabled {
  opacity: 0.3;
}
.edit-control:not(:disabled):hover {
  border-color: var(--color-accent);
}
@media (hover: hover) and (pointer: fine) and (min-width: 640px) {
  .edit-control {
    height: 2rem;
    width: 2rem;
  }
}
</style>
