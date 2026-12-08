<script setup lang="ts">
import type { IconName } from '~/utils/icons'
import { searchOptions, splitLabel } from '~/utils/search'

interface Option {
  id: string
  label: string
  // Secondary text on the right (for example "CR 1/4 · 50 XP")
  detail?: string
  icon?: IconName
}

const props = withDefaults(defineProps<{
  options: Option[]
  label: string
  placeholder?: string
  // Maximum number of visible options; if there are more, the user is asked to keep typing
  limit?: number
}>(), { placeholder: '', limit: 50 })

const emit = defineEmits<{ select: [id: string] }>()

const { t } = useI18n()
const uid = useId()
const inputId = `${uid}-input`
const listId = `${uid}-list`
const optionId = (index: number) => `${uid}-opt-${index}`

const query = ref('')
const open = ref(false)
const active = ref(0)

const result = computed(() => searchOptions(props.options, query.value, props.limit))
const matches = computed(() => result.value.matches)
const truncated = computed(() => result.value.total > matches.value.length)
const showList = computed(() => open.value)
const activeId = computed(() => (showList.value && matches.value.length ? optionId(active.value) : undefined))

// Text announced by the screen reader (polite region)
const countText = computed(() => (result.value.total === 0 ? t('searchSelect.noResults') : t('searchSelect.matches', result.value.total, { named: { n: result.value.total } })))
const announcement = computed(() => (showList.value ? countText.value : ''))

watch(query, () => {
  active.value = 0
})

function openList() {
  open.value = true
}

function close() {
  open.value = false
}

function move(step: number) {
  if (!open.value) {
    openList()
    return
  }
  const count = matches.value.length
  if (!count) return
  active.value = (active.value + step + count) % count
  nextTick(() => document.getElementById(optionId(active.value))?.scrollIntoView?.({ block: 'nearest' }))
}

function pick(index: number) {
  const match = matches.value[index]
  if (!match) return
  emit('select', match.option.id)
  query.value = ''
  close()
}

function onKeydown(event: KeyboardEvent) {
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      move(1)
      break
    case 'ArrowUp':
      event.preventDefault()
      move(-1)
      break
    case 'Enter':
      if (open.value && matches.value.length) {
        event.preventDefault()
        pick(active.value)
      }
      break
    case 'Escape':
      if (open.value || query.value) {
        event.preventDefault()
        query.value = ''
        close()
      }
      break
  }
}
</script>

<template>
  <div class="relative">
    <label :for="inputId" class="block text-sm text-muted">{{ label }}</label>
    <div class="relative">
      <AppIcon name="search" :size="18" class="pointer-events-none absolute left-3 top-3 text-muted" />
      <input
        :id="inputId"
        v-model="query"
        type="text"
        role="combobox"
        class="min-h-11 w-full rounded-lg border border-line bg-raised pr-3 pl-10 text-fg placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        :class="{ 'outline-2 outline-offset-2 outline-accent': showList }"
        :placeholder="placeholder"
        :aria-expanded="showList"
        :aria-controls="listId"
        :aria-activedescendant="activeId"
        aria-autocomplete="list"
        autocomplete="off"
        @input="openList"
        @keydown="onKeydown"
        @blur="close"
      >
    </div>

    <div
      v-show="showList"
      class="absolute inset-x-0 top-full z-10 mt-1 max-h-72 overflow-auto rounded-xl border border-line bg-raised p-1 shadow-lg"
      @mousedown.prevent
    >
      <ul :id="listId" role="listbox" :aria-label="label" class="m-0 list-none p-0">
      <li
        v-for="(match, index) in matches"
        :id="optionId(index)"
        :key="match.option.id"
        role="option"
        :aria-selected="index === active"
        class="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1 hover:bg-soft"
        :class="index === active ? 'bg-soft shadow-[inset_3px_0_0_var(--accent)]' : ''"
        data-option
        @click="pick(index)"
        @mousemove="active = index"
      >
        <span v-if="match.option.icon" class="flex size-6 flex-none items-center justify-center text-accent-ink">
          <AppIcon :name="match.option.icon" :size="18" />
        </span>
        <!-- A long detail wraps under the label instead of widening the list -->
        <span class="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2.5">
          <span class="min-w-0 max-w-full truncate">
            <template v-for="(part, partIndex) in splitLabel(match.option.label, match.range)" :key="partIndex">
              <b v-if="partIndex === 1 && part" class="font-bold underline decoration-accent underline-offset-4">{{ part }}</b>
              <template v-else>{{ part }}</template>
            </template>
          </span>
          <span v-if="match.option.detail" class="min-w-0 max-w-full text-sm text-muted [overflow-wrap:anywhere]">{{ match.option.detail }}</span>
        </span>
      </li>
      </ul>
      <p v-if="!matches.length" class="m-0 px-2.5 py-3 text-sm text-muted" data-empty>{{ t('searchSelect.noResults') }}</p>
      <p v-if="truncated" class="m-0 px-2.5 py-1 text-sm text-muted" data-truncated>{{ t('searchSelect.keepTyping', { n: matches.length }) }}</p>
      <div class="flex justify-between gap-2 px-2.5 pt-1.5 pb-0.5 text-[13px] text-muted" aria-hidden="true" data-help>
        <span>{{ countText }}</span>
        <span class="hidden lg:inline">{{ t('searchSelect.keys') }}</span>
      </div>
    </div>

    <p class="sr-only" role="status" aria-live="polite" data-testid="announcer">{{ announcement }}</p>
  </div>
</template>
