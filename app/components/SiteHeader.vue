<script setup lang="ts">
import { siteConfig } from '~~/site.config'
import { externalLinkAttrs, headerLinks } from '~/utils/links'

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
    <!-- Phones need a tighter row, or the brand name is cut. From 400px, where the two icon
         links appear, up to 448px gaps are not enough: those links and the theme button narrow.
         Below 360px every right-hand control narrows too. Heights stay at 44px -->
    <div class="flex h-16 items-center gap-2 px-2 max-[360px]:gap-1 max-[360px]:px-1 min-[400px]:max-[448px]:gap-1 min-[400px]:max-[448px]:px-1 sm:px-4">
      <button
        type="button"
        class="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-panel"
        :aria-label="t('nav.tools')"
        :title="t('nav.tools')"
        aria-haspopup="dialog"
        :aria-expanded="menuOpen"
        data-testid="tools-trigger"
        @click="openMenu"
      >
        <AppIcon name="menu" :size="22" />
      </button>

      <NuxtLink :to="localePath('index')" class="flex min-w-0 items-center gap-2 text-lg font-semibold">
        <BrandMark class="shrink-0" />
        <span class="truncate">{{ siteConfig.brandName }}</span>
      </NuxtLink>

      <div data-testid="header-controls" class="ml-auto flex shrink-0 items-center gap-1 max-[360px]:gap-0 max-[360px]:[&>a]:w-9 max-[360px]:[&>button]:w-9 min-[400px]:max-[448px]:gap-0 min-[400px]:max-[448px]:[&>button]:w-9 min-[448px]:max-sm:gap-0.5 md:gap-2">
        <!-- An icon on phones and tablets, the word from lg up -->
        <nav :aria-label="t('nav.mainLabel')" class="flex">
          <NuxtLink
            :to="localePath('about')"
            :aria-label="t('nav.about')"
            :title="t('nav.about')"
            class="flex size-11 items-center justify-center rounded-lg hover:bg-panel max-[360px]:w-9 lg:size-auto lg:px-3 lg:py-2"
            data-testid="header-about"
          >
            <AppIcon name="info" :size="18" class="lg:hidden" />
            <span class="hidden lg:inline">{{ t('nav.about') }}</span>
          </NuxtLink>
        </nav>
        <LanguageSwitch class="hidden lg:flex" />
        <LanguageSwitch compact class="lg:hidden" />
        <a
          v-for="link in headerLinks"
          :key="link.href"
          :href="link.href"
          v-bind="externalLinkAttrs"
          :aria-label="t(link.labelKey)"
          :title="t(link.labelKey)"
          class="hidden size-11 items-center justify-center rounded-lg border border-line hover:bg-panel min-[400px]:flex min-[400px]:max-[448px]:w-9 lg:size-9"
        >
          <AppIcon :name="link.icon" :size="18" />
        </a>
        <ThemeToggle />
      </div>
    </div>
    <PinnedHotbar />
    <ToolsDrawer v-if="menuOpen" :return-focus="opener" @close="menuOpen = false" />
  </header>
</template>
