<script setup lang="ts">
import { siteConfig } from '~~/site.config'

const { t, locale } = useI18n()

usePageSeo({ titleKey: 'home.title', descriptionKey: 'home.lead' })
// El WebSite JSON-LD (nombre y URL desde site.config) lo emite nuxt-schema-org en cada página, portada incluida

const audiences = ['players', 'gms'] as const
const systemName = (names: { en: string, es?: string }) => (locale.value === 'es' ? names.es : undefined) ?? names.en
</script>

<template>
  <main class="mx-auto max-w-6xl px-4 py-12 lg:py-20">
    <section>
      <p class="text-sm font-semibold uppercase tracking-wide text-accent">{{ t('home.kicker') }}</p>
      <h1 class="mt-3 max-w-3xl text-4xl font-bold leading-tight lg:text-6xl">{{ t('home.title') }}</h1>
      <p class="mt-5 max-w-2xl text-lg text-muted">{{ t('home.lead') }}</p>
      <div class="mt-8 flex flex-wrap gap-3">
        <a href="#tools" class="flex min-h-11 items-center rounded-lg bg-accent px-5 font-medium text-bg">{{ t('home.browse') }}</a>
        <a :href="siteConfig.repoUrl" rel="noopener" class="flex min-h-11 items-center rounded-lg border border-line bg-raised px-5 font-medium">{{ t('home.github') }}</a>
      </div>
    </section>

    <section id="tools" class="mt-16 grid gap-6 md:grid-cols-2">
      <article v-for="audience in audiences" :key="audience" class="rounded-2xl border border-line bg-panel p-6">
        <h2 class="mb-3 text-2xl font-semibold">{{ t(`nav.${audience}`) }}</h2>
        <PlannedToolList :tools="toolsFor(audience)" long-chip />
      </article>
    </section>

    <section class="mt-16">
      <h2 class="text-2xl font-semibold">{{ t('home.systems') }}</h2>
      <ul class="mt-4 flex flex-wrap gap-2">
        <li v-for="system in systems" :key="system.id" class="rounded-full border border-line bg-raised px-4 py-1.5 text-sm">{{ systemName(system.names) }}</li>
      </ul>
      <a :href="contributingUrl" rel="noopener" class="mt-4 inline-flex min-h-11 items-center text-accent underline">{{ t('home.missingSystem') }}</a>
    </section>
  </main>
</template>
