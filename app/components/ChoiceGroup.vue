<script setup lang="ts">
import type { IconName } from '~/utils/icons'

export interface ChoiceOption {
  value: string
  label: string
  icon?: IconName
}

const props = defineProps<{
  options: readonly ChoiceOption[]
  modelValue: string
  // Accessible name of the whole group
  label: string
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

// Largest number of options shown as segments on a narrow screen
const MAX_NARROW_SEGMENTS = 3
const id = useId()
const root = ref<HTMLElement | null>(null)
const segments = ref<HTMLElement | null>(null)
const wide = ref(true)
// True when the segments do not fit in one row at their natural size
const overflowing = ref(false)
const buttons = ref<HTMLButtonElement[]>([])

// More than 3 options below 1024 px, or options that would need a second row: a dropdown instead
const asDropdown = computed(() => (props.options.length > MAX_NARROW_SEGMENTS && !wide.value) || overflowing.value)

// In dropdown mode the root is only as wide as the select, so comparing against it can never say that
// there is room again. Each measurement therefore starts by showing the segments (the DOM is patched
// in nextTick, before the browser paints) and only then decides whether they fit.
async function measure() {
  if (!segments.value || !root.value) return
  overflowing.value = false
  await nextTick()
  const el = segments.value
  const box = root.value
  if (!el || !box) return
  overflowing.value = el.scrollWidth > box.clientWidth + 1
}

let query: MediaQueryList | undefined
let observer: ResizeObserver | undefined
const onQuery = () => { wide.value = query?.matches ?? true; measure() }

onMounted(() => {
  if (typeof window.matchMedia === 'function') {
    query = window.matchMedia('(min-width: 1024px)')
    onQuery()
    query.addEventListener('change', onQuery)
  }
  if (typeof ResizeObserver !== 'undefined' && root.value) {
    observer = new ResizeObserver(measure)
    observer.observe(root.value)
  }
  // A container that sizes to its content does not resize when the window does, so listen to the window too
  window.addEventListener('resize', measure)
  measure()
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', measure)
  query?.removeEventListener('change', onQuery)
  observer?.disconnect()
})
watch(() => props.options, () => nextTick(measure), { deep: true })

function onKeydown(event: KeyboardEvent, index: number) {
  const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
  if (!step) return
  event.preventDefault()
  const next = (index + step + props.options.length) % props.options.length
  emit('update:modelValue', props.options[next]!.value)
  buttons.value[next]?.focus()
}

function onSelect(event: Event) {
  emit('update:modelValue', (event.target as HTMLSelectElement).value)
}

const selectedIndex = computed(() => Math.max(0, props.options.findIndex(item => item.value === props.modelValue)))
</script>

<template>
  <div ref="root" class="relative min-w-0" data-testid="choice-group" :data-mode="asDropdown ? 'dropdown' : 'segments'">
    <div class="relative">
      <select
        v-if="asDropdown"
        :id="`${id}-select`"
        :value="modelValue"
        :aria-label="label"
        class="min-h-9 w-full appearance-none rounded-lg border border-line bg-raised py-1 pl-3 pr-9 text-sm font-medium"
        data-testid="choice-select"
        @change="onSelect"
      >
        <option v-for="item in options" :key="item.value" :value="item.value">{{ item.label }}</option>
      </select>
      <AppIcon v-if="asDropdown" name="chevron-down" :size="16" class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
    </div>
    <!-- Always in the DOM so its natural width can be measured; hidden and clamped to the root width (inset-x-0, overflow-hidden) while the dropdown is shown, so it cannot widen the page -->
    <div
      ref="segments"
      role="radiogroup"
      :aria-label="label"
      class="grid auto-cols-fr grid-flow-col gap-1 overflow-hidden rounded-lg border border-line bg-soft p-0.5"
      :class="asDropdown ? 'invisible absolute inset-x-0 top-0 h-0 border-0 p-0' : ''"
      :aria-hidden="asDropdown ? 'true' : undefined"
      data-testid="choice-segments"
    >
      <button
        v-for="(item, index) in options"
        :key="item.value"
        :ref="(el) => { if (el) buttons[index] = el as HTMLButtonElement }"
        type="button"
        role="radio"
        :aria-checked="item.value === modelValue"
        :tabindex="asDropdown ? -1 : index === selectedIndex ? 0 : -1"
        class="flex min-h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium"
        :class="item.value === modelValue ? 'bg-accent text-on-accent' : 'text-fg hover:bg-panel'"
        @click="emit('update:modelValue', item.value)"
        @keydown="onKeydown($event, index)"
      >
        <AppIcon v-if="item.icon" :name="item.icon" :size="14" />
        {{ item.label }}
      </button>
    </div>
  </div>
</template>
