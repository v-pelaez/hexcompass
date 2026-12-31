<script setup lang="ts">
const props = withDefaults(defineProps<{
  // What the help is about: it completes the button's accessible name
  label: string
  // Plain-language explanation; the default slot can replace it
  text?: string
  // Edge of the trigger the popover lines up with, before clamping to the viewport
  align?: 'start' | 'end'
  // Toolbar variant: a 36 px square button like the icon buttons next to it
  square?: boolean
}>(), { text: undefined, align: 'end', square: false })

const { t } = useI18n()
const id = useId()

// Space kept between the popover and the viewport edge
const MARGIN = 8

const open = ref(false)
// A click keeps the popover open after the pointer leaves
const pinned = ref(false)
const shift = ref(0)
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const popover = ref<HTMLElement | null>(null)

// `align` alone cannot know where in the row the trigger sits, so measure and nudge
async function clamp() {
  shift.value = 0
  await nextTick()
  if (!popover.value) return
  const { left, right } = popover.value.getBoundingClientRect()
  const viewport = document.documentElement.clientWidth
  let offset = Math.min(0, viewport - MARGIN - right)
  if (left + offset < MARGIN) offset = MARGIN - left
  shift.value = offset
}

function show() {
  if (open.value) return
  open.value = true
  clamp()
}

function close() {
  open.value = false
  pinned.value = false
}

// Focus and hover already opened the popover when a tap's click arrives,
// so the first click pins it and only the next one closes it
function onClick() {
  if (pinned.value) return close()
  show()
  pinned.value = true
}

// Touch has no hover: its emulated pointer events must not compete with the click
function onPointerEnter(event: PointerEvent) {
  if (event.pointerType === 'mouse') show()
}

function onPointerLeave(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || pinned.value) return
  if (!root.value?.contains(document.activeElement)) close()
}

function onFocusOut(event: FocusEvent) {
  if (!root.value?.contains(event.relatedTarget as Node | null)) close()
}

function onDocumentPointerDown(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) close()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !open.value) return
  // Focus first: focusing the trigger opens the popover again
  if (popover.value?.contains(document.activeElement)) trigger.value?.focus()
  close()
}

function onResize() {
  if (open.value) clamp()
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown)
  document.addEventListener('keydown', onKeydown)
  window.addEventListener('resize', onResize)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  document.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', onResize)
})
</script>

<template>
  <span ref="root" data-no-tool-use class="relative inline-flex align-middle" @pointerenter="onPointerEnter" @pointerleave="onPointerLeave" @focusout="onFocusOut">
    <!-- 44 px hit area around a 28 px circle; the negative margin keeps rows compact -->
    <button
      ref="trigger"
      type="button"
      class="group flex shrink-0 items-center justify-center"
      :class="props.square ? 'size-9 rounded-lg border border-line bg-raised hover:bg-panel' : '-my-2 size-11 rounded-full'"
      :aria-label="t('help.buttonLabel', { label: props.label })"
      :aria-expanded="open"
      :aria-controls="id"
      :aria-describedby="id"
      @focus="show"
      @click="onClick"
    >
      <AppIcon v-if="props.square" name="circle-help" :size="18" />
      <span
        v-else
        class="flex size-7 items-center justify-center rounded-full border"
        :class="open ? 'border-accent bg-soft text-accent-ink' : 'border-line bg-raised text-muted group-hover:border-accent group-hover:text-accent-ink'"
      >
        <AppIcon name="circle-help" :size="16" />
      </span>
    </button>
    <!-- The outer box has padding instead of a gap, so the pointer can reach the popover -->
    <span
      v-show="open"
      :id="id"
      ref="popover"
      role="tooltip"
      tabindex="-1"
      class="absolute top-full z-30 block w-[250px] max-w-[calc(100vw-1rem)] pt-1.5"
      :class="props.align === 'start' ? 'left-0' : 'right-0'"
      :style="{ transform: `translateX(${shift}px)` }"
    >
      <span class="block whitespace-normal rounded-[10px] border border-accent bg-raised px-3 py-2.5 text-left text-sm font-normal normal-case leading-snug text-fg shadow-lg">
        <slot>{{ props.text }}</slot>
      </span>
    </span>
  </span>
</template>
