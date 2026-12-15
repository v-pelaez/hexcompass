<script setup lang="ts">
import { siteConfig } from '~~/site.config'

const { t } = useI18n()
const localePath = useLocalePath()
const menuOpen = ref(false)
// The button that opened the menu, to give it back the focus on close
const opener = ref<HTMLElement | null>(null)

// Taken from the event: Safari does not focus a button when it is clicked
function openMenu(event: Event) {
  opener.value = event.currentTarget as HTMLElement
  menuOpen.value = true
}

// The header grows with the pinned tools bar: publish its real height for the
// offsets of whatever sits below it. Only after mount, so hydration is unaffected
const header = ref<HTMLElement | null>(null)
let observer: ResizeObserver | undefined

function publishHeight() {
  if (header.value) document.documentElement.style.setProperty('--header-height', `${header.value.offsetHeight}px`)
}

onMounted(() => {
  if (!header.value) return
  observer = new ResizeObserver(publishHeight)
  observer.observe(header.value, { box: 'border-box' })
  // The pins load on mount and the observer only reports on the next frame: too
  // late for the router, which scrolls to a linked #section right after the bar renders
  nextTick(publishHeight)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  document.documentElement.style.removeProperty('--header-height')
})
</script>

<template>
  <header ref="header" class="sticky top-0 z-20 border-b border-line bg-bg/95 backdrop-blur">
    <div class="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
      <button
        type="button"
        class="flex size-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-line hover:bg-panel md:w-auto md:px-3 lg:min-h-9"
        :aria-label="t('nav.tools')"
        aria-haspopup="dialog"
        :aria-expanded="menuOpen"
        data-testid="tools-trigger"
        @click="openMenu"
      >
        <AppIcon name="tools" :size="18" />
        <span class="hidden md:inline">{{ t('nav.tools') }}</span>
      </button>

      <NuxtLink :to="localePath('index')" class="flex min-w-0 items-center gap-2 text-lg font-semibold">
        <BrandMark class="shrink-0" />
        <span class="truncate">{{ siteConfig.brandName }}</span>
      </NuxtLink>

      <nav :aria-label="t('nav.mainLabel')" class="ml-4 hidden items-center gap-1 lg:flex">
        <NuxtLink :to="localePath('about')" class="rounded-lg px-3 py-2 hover:bg-panel">{{ t('nav.about') }}</NuxtLink>
      </nav>

      <div class="ml-auto flex shrink-0 items-center gap-1 md:gap-2">
        <LanguageSwitch class="hidden lg:flex" />
        <LanguageSwitch compact class="lg:hidden" />
        <a
          :href="siteConfig.repoUrl"
          rel="noopener"
          :aria-label="t('nav.starOnGithub')"
          :title="t('nav.starOnGithub')"
          class="flex size-11 items-center justify-center rounded-lg border border-line hover:bg-panel lg:size-9"
        >
          <AppIcon name="github" :size="18" />
        </a>
        <ThemeToggle />
      </div>
    </div>
    <PinnedHotbar />
    <ToolsDrawer v-if="menuOpen" :return-focus="opener" @close="menuOpen = false" />
  </header>
</template>
