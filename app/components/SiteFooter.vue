<script setup lang="ts">
import { siteConfig } from '~~/site.config'
import { contributingUrl, externalLinkAttrs, portfolioHost } from '~/utils/links'

const { t } = useI18n()
const localePath = useLocalePath()
const link = 'flex min-h-11 items-center hover:text-accent-ink lg:min-h-0'
</script>

<template>
  <footer class="border-t border-line bg-panel">
    <div class="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
      <div>
        <p class="flex items-center gap-2 text-lg font-semibold"><BrandMark />{{ siteConfig.brandName }}</p>
        <p class="mt-2 text-sm text-muted">
          <a :href="siteConfig.portfolioUrl" v-bind="externalLinkAttrs" class="hover:text-accent-ink">{{ t('footer.madeBy') }}</a>
        </p>
      </div>
      <div>
        <h2 class="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">{{ t('footer.project') }}</h2>
        <ul class="text-sm">
          <li><NuxtLink :to="localePath('about')" :class="link">{{ t('nav.about') }}</NuxtLink></li>
          <li><a :href="siteConfig.repoUrl" v-bind="externalLinkAttrs" :class="link">{{ t('footer.source') }}</a></li>
          <li><a :href="siteConfig.discordUrl" v-bind="externalLinkAttrs" :class="link">{{ t('nav.discordFeedback') }}</a></li>
          <li><a :href="contributingUrl" v-bind="externalLinkAttrs" :class="link">{{ t('footer.addSystem') }}</a></li>
        </ul>
      </div>
      <div>
        <h2 class="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">{{ t('footer.author') }}</h2>
        <ul class="text-sm">
          <li><a :href="siteConfig.portfolioUrl" v-bind="externalLinkAttrs" :class="link">{{ t('footer.portfolio') }} &middot; {{ portfolioHost }}</a></li>
          <li><NuxtLink :to="localePath({ name: 'about', hash: '#licenses' })" :class="link">{{ t('footer.licenses') }}</NuxtLink></li>
        </ul>
      </div>
    </div>
    <p class="mx-auto max-w-6xl border-t border-line px-4 py-4 text-xs text-muted">{{ t('footer.legal') }}</p>
  </footer>
</template>
