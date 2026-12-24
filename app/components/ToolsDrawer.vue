<script setup lang="ts">
import { externalLinkAttrs, headerLinks } from '~/utils/links'

// Modal side panel with the tools menu. The parent renders it only while it is
// open, so mounting means opening and unmounting means closing
const props = defineProps<{ returnFocus?: HTMLElement | null }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const route = useRoute()

const panel = ref<HTMLElement | null>(null)
const closeButton = ref<HTMLButtonElement | null>(null)
let previousOverflow = ''

watch(() => route.fullPath, () => emit('close'))

// A link to the current page does not change the route, so a followed link closes too.
// The router prevents the default only when it handles the click (not for "open in new tab")
function onClick(event: MouseEvent) {
  if (event.defaultPrevented && (event.target as Element).closest('a')) emit('close')
}

// Escape closes; Tab wraps around so that focus never leaves the panel
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    emit('close')
    return
  }
  if (event.key !== 'Tab' || !panel.value) return
  // The phone-only links are hidden on wider screens and cannot take the focus
  const focusable = [...panel.value.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')]
    .filter(element => getComputedStyle(element).display !== 'none')
  const first = focusable[0]
  const last = focusable.at(-1)
  const active = document.activeElement
  const inside = panel.value.contains(active)
  if (event.shiftKey && (!inside || active === first)) {
    event.preventDefault()
    last?.focus()
  }
  else if (!event.shiftKey && (!inside || active === last)) {
    event.preventDefault()
    first?.focus()
  }
}

onMounted(() => {
  previousOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  document.addEventListener('keydown', onKeydown)
  closeButton.value?.focus()
})
onBeforeUnmount(() => {
  document.documentElement.style.overflow = previousOverflow
  document.removeEventListener('keydown', onKeydown)
  props.returnFocus?.focus()
})
</script>

<template>
  <!-- In the body: the header's backdrop filter would otherwise confine a fixed element -->
  <Teleport to="body">
    <div class="fixed inset-0 z-50">
      <div class="absolute inset-0 bg-black/50" data-testid="drawer-backdrop" @click="emit('close')" />
      <div
        ref="panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tools-drawer-title"
        class="drawer absolute inset-y-0 left-0 flex w-[min(22rem,calc(100vw-3rem))] flex-col border-r border-line bg-raised shadow-lg"
        data-testid="tools-drawer"
        @click="onClick"
      >
        <div class="flex items-center justify-between border-b border-line py-2 pl-4 pr-2">
          <h2 id="tools-drawer-title" class="font-display text-lg font-semibold">{{ t('nav.tools') }}</h2>
          <button ref="closeButton" type="button" class="flex size-11 items-center justify-center rounded-lg hover:bg-panel" :aria-label="t('nav.closeMenu')" data-testid="drawer-close" @click="emit('close')">
            <AppIcon name="x" />
          </button>
        </div>
        <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
          <ToolMenuList />
        </div>
        <!-- Phones only: hidden as a whole on wider screens, so no empty bordered foot is left.
             Each link is hidden too: that is what keeps them out of the focus trap -->
        <nav :aria-label="t('nav.mainLabel')" class="flex shrink-0 flex-col border-t border-line px-3 pb-4 pt-2 min-[400px]:hidden">
          <a
            v-for="link in headerLinks"
            :key="link.href"
            :href="link.href"
            v-bind="externalLinkAttrs"
            class="flex min-h-11 items-center gap-2 rounded-lg px-2 hover:bg-panel min-[400px]:hidden"
          >
            <AppIcon :name="link.icon" :size="18" />
            {{ t(link.labelKey) }}
          </a>
        </nav>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .drawer {
    animation: drawer-in 0.2s ease-out;
  }
}

@keyframes drawer-in {
  from {
    transform: translateX(-100%);
  }
}
</style>
