<script setup lang="ts">
import { siteConfig } from '~~/site.config'

const { t } = useI18n()
const localePath = useLocalePath()
const menuOpen = ref(false)
</script>

<template>
  <header class="sticky top-0 z-20 border-b border-line bg-bg/95 backdrop-blur">
    <div class="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
      <NuxtLink :to="localePath('index')" class="flex items-center gap-2 font-serif text-lg font-semibold">
        <BrandMark />
        {{ siteConfig.brandName }}
      </NuxtLink>

      <nav :aria-label="t('nav.mainLabel')" class="ml-6 hidden items-center gap-1 lg:flex">
        <NavDropdown :label="t('nav.players')" :tools="toolsFor('players')" />
        <NavDropdown :label="t('nav.gms')" :tools="toolsFor('gms')" />
        <NuxtLink :to="localePath('about')" class="rounded-lg px-3 py-2 hover:bg-panel">{{ t('nav.about') }}</NuxtLink>
      </nav>

      <div class="ml-auto flex items-center gap-2">
        <div class="hidden lg:block"><LanguageSwitch /></div>
        <ThemeToggle />
        <a :href="siteConfig.repoUrl" rel="noopener" class="hidden rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-panel lg:block">{{ t('nav.starOnGithub') }}</a>
        <button type="button" class="flex size-11 items-center justify-center rounded-lg hover:bg-panel lg:hidden" :aria-label="t('nav.menu')" aria-haspopup="dialog" :aria-expanded="menuOpen" @click="menuOpen = true">
          <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
      </div>
    </div>
    <MenuSheet :open="menuOpen" @close="menuOpen = false" />
  </header>
</template>
