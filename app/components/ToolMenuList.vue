<script setup lang="ts">
import { usePinnedTools } from '~/composables/usePinnedTools'
import { groupToolsByCategory, plannedToolPath, plannedTools, toolsFor, type ToolFilterValue } from '~/utils/plannedTools'

// Filter chips, editable Pinned section and tools by category, as shown in the tools drawer
const { t, locale } = useI18n()
const pins = usePinnedTools()

const filter = ref<ToolFilterValue>('all')
const counts: Record<ToolFilterValue, number> = {
  all: toolsFor('all').length,
  players: toolsFor('players').length,
  gms: toolsFor('gms').length,
}
const groups = computed(() => groupToolsByCategory(toolsFor(filter.value)))

const pinnedItems = computed(() => pins.pinned.value.flatMap((id) => {
  const tool = plannedTools.find(item => item.id === id)
  const path = tool && plannedToolPath(tool, locale.value)
  return tool && path ? [{ tool, path }] : []
}))

const root = ref<HTMLElement | null>(null)
const pinnedList = ref<HTMLElement | null>(null)
const editButton = ref<HTMLButtonElement | null>(null)
const editing = ref(false)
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

function onPinnedKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !editing.value) return
  // Keep Escape from closing the surrounding ToolsDrawer while leaving edit mode
  event.stopPropagation()
  void stopEditing()
}

// With nothing left to edit the Pinned section goes away, so edit mode ends too
watch(() => pinnedItems.value.length, (length) => {
  if (length === 0) {
    editing.value = false
    dragFrom.value = null
  }
})

async function moveBy(index: number, step: -1 | 1) {
  pins.move(index, index + step)
  // A button that became disabled (the tool reached an end) loses focus, so move it to the other arrow
  await nextTick()
  const item = pinnedList.value?.querySelector<HTMLElement>(`[data-edit-index="${index + step}"]`)
  const same = item?.querySelector<HTMLButtonElement>(`[data-move="${step}"]`)
  const other = item?.querySelector<HTMLButtonElement>(`[data-move="${-step}"]`)
  ;(same && !same.disabled ? same : other)?.focus()
}

async function unpin(id: string, index: number) {
  const wasLast = pinnedItems.value.length === 1
  pins.toggle(id)
  await nextTick()
  // The last unpin removes the Pinned section: move focus to the first filter button below
  if (wasLast) {
    root.value?.querySelector<HTMLElement>('[data-filter], a[href], button:not([disabled])')?.focus()
    return
  }
  // Keep focus inside the list: the next row, or the previous one if it was the last
  const rows = pinnedList.value?.querySelectorAll<HTMLElement>('[data-edit-index]')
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
  <div ref="root">
    <section
      v-if="pinnedItems.length > 0"
      data-group="pinned"
      aria-labelledby="tool-menu-pinned"
      class="mb-3 rounded-xl border border-line bg-panel p-2.5"
      @keydown="onPinnedKeydown"
    >
      <div class="mb-1.5 flex items-center justify-between gap-2">
        <h3 id="tool-menu-pinned" class="text-xs font-bold uppercase tracking-wide text-accent-ink">
          {{ t('pins.pinnedSection') }}
        </h3>
        <button
          ref="editButton"
          type="button"
          class="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-raised px-2.5 text-xs font-semibold hover:border-accent"
          :aria-label="editing ? t('pins.done') : t('pins.edit')"
          data-testid="edit-pins"
          @click="toggleEditing"
        >
          <AppIcon :name="editing ? 'check' : 'pencil'" :size="14" />
          <span>{{ editing ? t('pins.done') : t('pins.editShort') }}</span>
        </button>
      </div>
      <ul ref="pinnedList" class="grid gap-1">
        <li
          v-for="({ tool, path }, index) in pinnedItems"
          :key="tool.id"
          :data-tool="tool.id"
          :data-edit-index="editing ? index : undefined"
          :draggable="editing"
          @dragstart="editing && onDragStart($event, index)"
          @dragover="editing && $event.preventDefault()"
          @drop.prevent="editing && onDrop(index)"
          @dragend="dragFrom = null"
        >
          <div
            v-if="editing"
            class="flex min-h-11 items-center gap-2 rounded-lg border border-dashed border-line bg-raised px-2 py-1 sm:cursor-grab"
            :class="dragFrom === index ? 'opacity-50' : ''"
          >
            <span class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-soft text-accent-ink">
              <AppIcon :name="tool.icon" :size="16" />
            </span>
            <span class="min-w-0 flex-1 truncate text-sm font-medium">{{ t(tool.nameKey) }}</span>
            <div class="flex shrink-0 items-center gap-1">
              <button
                type="button"
                class="flex size-8 items-center justify-center rounded-lg border border-line bg-raised hover:border-accent disabled:cursor-default disabled:opacity-35"
                :disabled="index === 0"
                :aria-label="t('pins.moveUp', { name: t(tool.nameKey) })"
                data-move="-1"
                @click="moveBy(index, -1)"
              >
                <AppIcon name="arrow-up" :size="15" />
              </button>
              <button
                type="button"
                class="flex size-8 items-center justify-center rounded-lg border border-line bg-raised hover:border-accent disabled:cursor-default disabled:opacity-35"
                :disabled="index === pinnedItems.length - 1"
                :aria-label="t('pins.moveDown', { name: t(tool.nameKey) })"
                data-move="1"
                @click="moveBy(index, 1)"
              >
                <AppIcon name="arrow-down" :size="15" />
              </button>
              <button
                type="button"
                class="flex size-8 items-center justify-center rounded-lg border border-line bg-raised hover:border-accent"
                :aria-label="t('pins.unpin', { name: t(tool.nameKey) })"
                data-unpin
                @click="unpin(tool.id, index)"
              >
                <AppIcon name="x" :size="15" />
              </button>
            </div>
          </div>
          <NuxtLink
            v-else
            :to="path"
            class="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-soft"
          >
            <span class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-soft text-accent-ink">
              <AppIcon :name="tool.icon" :size="16" />
            </span>
            <span class="truncate text-sm font-medium">{{ t(tool.nameKey) }}</span>
          </NuxtLink>
        </li>
      </ul>
    </section>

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
