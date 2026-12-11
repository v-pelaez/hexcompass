<script setup lang="ts">
import { NuxtLink } from '#components'
import { movePin, usePinnedTools } from '~/composables/usePinnedTools'
import { plannedToolPath, plannedTools, type PlannedTool } from '~/utils/plannedTools'

const { t, locale } = useI18n()
const pins = usePinnedTools()

const listEl = ref<HTMLElement>()
const announcement = ref('')
// While dragging, the new order lives here and is saved only on release
const dragId = ref<string | null>(null)
const draft = ref<string[] | null>(null)
// Last pointer position, to know the direction of travel
let last = { x: 0, y: 0 }

const items = computed(() => (draft.value ?? pins.pinned.value).flatMap((id) => {
  const tool = plannedTools.find(item => item.id === id)
  return tool ? [{ tool, path: plannedToolPath(tool, locale.value) }] : []
}))

const handleOf = (id: string) => listEl.value?.querySelector<HTMLElement>(`[data-pinned-id="${id}"] [data-testid="handle"]`)

function announce(tool: PlannedTool) {
  const position = pins.pinned.value.indexOf(tool.id) + 1
  announcement.value = t('pins.moved', { name: t(tool.nameKey), position, total: pins.pinned.value.length })
}

function moveTo(tool: PlannedTool, to: number) {
  const from = pins.pinned.value.indexOf(tool.id)
  if (from < 0 || to < 0 || to >= pins.pinned.value.length || to === from) return
  pins.move(from, to)
  announce(tool)
}

const KEY_STEPS: Record<string, number> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }

async function onKeydown(event: KeyboardEvent, tool: PlannedTool) {
  const step = KEY_STEPS[event.key]
  if (!step) return
  event.preventDefault()
  moveTo(tool, pins.pinned.value.indexOf(tool.id) + step)
  // Moving the <li> in the DOM can drop the focus
  await nextTick()
  handleOf(tool.id)?.focus()
}

// Pointer events instead of native drag and drop, which does not work on touch screens
function dragStart(event: PointerEvent, id: string) {
  if (event.button !== 0 || dragId.value) return
  dragId.value = id
  last = { x: event.clientX, y: event.clientY }
  draft.value = [...pins.pinned.value]
  // Listens on window to keep following the drag even if the pointer leaves the handle or the <li> moves
  window.addEventListener('pointermove', dragMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerCancel)
}

function dragMove(event: PointerEvent) {
  const id = dragId.value
  const list = draft.value
  const dx = event.clientX - last.x
  const dy = event.clientY - last.y
  last = { x: event.clientX, y: event.clientY }
  if (!id || !list || !listEl.value) return
  // The target is the item under the pointer; the grid can have several columns
  const rects = [...listEl.value.querySelectorAll('[data-pinned-id]')].map(el => el.getBoundingClientRect())
  const to = rects.findIndex(rect => event.clientX >= rect.left && event.clientX < rect.right && event.clientY >= rect.top && event.clientY < rect.bottom)
  const from = list.indexOf(id)
  const own = rects[from]
  const target = rects[to]
  if (!own || !target || to === from) return
  // Swaps only once the pointer passes the middle of the target while moving towards it. Cards
  // differ in height, so after a swap the target can still be under the pointer: without this
  // the two would swap back on every move
  const sameRow = Math.abs(target.top - own.top) < 1
  const travel = sameRow ? dx : dy
  const pastMiddle = sameRow
    ? event.clientX - (target.left + target.right) / 2
    : event.clientY - (target.top + target.bottom) / 2
  const direction = Math.sign(to - from)
  if (travel * direction > 0 && pastMiddle * direction >= 0) draft.value = movePin(list, from, to)
}

function stopListening() {
  window.removeEventListener('pointermove', dragMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerCancel)
}

function dragEnd(commit: boolean) {
  stopListening()
  const id = dragId.value
  const to = id ? (draft.value?.indexOf(id) ?? -1) : -1
  dragId.value = null
  draft.value = null
  const tool = plannedTools.find(item => item.id === id)
  if (commit && tool) moveTo(tool, to)
}

const onPointerUp = () => dragEnd(true)
const onPointerCancel = () => dragEnd(false)

onBeforeUnmount(stopListening)

// The focused button disappears with its item, so the focus moves to a neighbour
async function unpin(id: string) {
  const index = pins.pinned.value.indexOf(id)
  pins.toggle(id)
  const next = pins.pinned.value[Math.min(index, pins.pinned.value.length - 1)]
  // With no pins left the section is gone: go back to the card of the tool
  const fallback = document.querySelector<HTMLElement>(`[data-tool="${id}"] [data-testid="pin-toggle"]`)
  await nextTick()
  if (next) listEl.value?.querySelector<HTMLElement>(`[data-pinned-id="${next}"] [data-testid="unpin"]`)?.focus()
  else fallback?.focus()
}
</script>

<template>
  <section v-if="items.length > 0" aria-labelledby="pinned-title" class="rounded-2xl border border-line bg-panel p-3 sm:p-4">
    <h2 id="pinned-title" class="flex items-center gap-2 text-2xl font-semibold">
      <AppIcon name="pin" :size="24" class="text-accent" />
      {{ t('pins.sectionTitle') }}
    </h2>
    <p class="mt-1 text-sm text-muted">{{ t('pins.sectionHint') }}</p>
    <ul ref="listEl" class="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      <li
        v-for="{ tool, path } in items"
        :key="tool.id"
        class="flex items-start gap-2 rounded-2xl border bg-raised p-3"
        :class="dragId === tool.id ? 'border-accent' : 'border-line'"
        :data-pinned-id="tool.id"
      >
        <button
          type="button"
          class="flex size-11 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-lg border border-line bg-panel text-muted hover:text-fg"
          :aria-label="t('pins.reorder', { name: t(tool.nameKey) })"
          data-testid="handle"
          @pointerdown="dragStart($event, tool.id)"
          @keydown="onKeydown($event, tool)"
        >
          <AppIcon name="grip-vertical" :size="18" />
        </button>
        <component :is="path ? NuxtLink : 'div'" :to="path" class="group flex min-h-11 min-w-0 flex-1 items-start gap-2">
          <span class="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-soft text-accent">
            <AppIcon :name="tool.icon" :size="22" />
          </span>
          <span class="flex min-w-0 flex-col wrap-break-word">
            <span class="font-semibold group-hover:text-accent-ink">{{ t(tool.nameKey) }}</span>
            <span class="text-sm text-muted">{{ t(tool.descriptionKey) }}</span>
          </span>
        </component>
        <button
          type="button"
          class="flex size-11 shrink-0 items-center justify-center rounded-lg border border-accent bg-soft text-accent-ink"
          :aria-label="t('pins.unpin', { name: t(tool.nameKey) })"
          data-testid="unpin"
          @click="unpin(tool.id)"
        >
          <AppIcon name="pin-off" :size="18" />
        </button>
      </li>
    </ul>
    <p class="sr-only" role="status" aria-live="polite" data-testid="announcer">{{ announcement }}</p>
  </section>
</template>
