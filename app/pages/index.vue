<script setup lang="ts">
import { usePinnedTools } from '~/composables/usePinnedTools'
import { groupToolsByCategory } from '~/utils/plannedTools'

const { t, locale } = useI18n()

usePageSeo({ titleKey: 'home.title', descriptionKey: 'home.lead' })
// nuxt-schema-org emits the WebSite JSON-LD (name and URL from site.config) on every page, including the home page

const kicker = [
  { key: 'free', icon: 'heart' },
  { key: 'open', icon: 'code' },
  { key: 'any', icon: 'hexagon' },
] as const

// Grid filter: not saved, always starts on "All"
const filter = ref<ToolFilterValue>('all')
const groups = computed(() => groupToolsByCategory(toolsFor(filter.value)))
const categoryIcons = { live: 'zap', prep: 'compass', character: 'players' } as const
const { pinned } = usePinnedTools()
const counts = { all: toolsFor('all').length, players: toolsFor('players').length, gms: toolsFor('gms').length }

const systemName = (names: { en: string, es?: string }) => (locale.value === 'es' ? names.es : undefined) ?? names.en
</script>

<template>
  <main class="mx-auto max-w-6xl px-4 py-8 lg:py-12">
    <section>
      <ul class="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold uppercase tracking-wide text-accent-ink">
        <li v-for="item in kicker" :key="item.key" class="inline-flex items-center gap-1.5">
          <AppIcon :name="item.icon" :size="16" />
          {{ t(`home.kicker.${item.key}`) }}
        </li>
      </ul>
      <h1 class="mt-3 max-w-3xl text-3xl font-bold leading-tight lg:text-5xl">{{ t('home.title') }}</h1>
      <p class="mt-3 max-w-2xl text-base text-muted lg:text-lg">{{ t('home.lead') }}</p>
    </section>

    <PinnedTools v-if="pinned.length > 0" class="mt-8" />

    <section id="tools" class="mt-8">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="flex items-center gap-2 text-2xl font-semibold">
          <AppIcon name="tools" :size="24" class="text-accent" />
          {{ t('home.allTools') }}
        </h2>
        <ToolFilter v-model="filter" :counts="counts" />
      </div>
      <div aria-live="polite">
        <section v-for="group in groups" :key="group.category" :aria-labelledby="`category-${group.category}`" class="mt-6">
          <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line pb-2">
            <h3 :id="`category-${group.category}`" class="flex items-center gap-2 text-lg font-semibold">
              <AppIcon :name="categoryIcons[group.category]" :size="18" class="text-accent-ink" />
              {{ t(`categories.${group.category}.name`) }}
            </h3>
            <p class="text-sm text-muted">{{ t(`categories.${group.category}.description`) }}</p>
          </div>
          <ul class="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <li v-for="item in group.tools" :key="item.id" class="flex">
              <ToolCard :tool="item" class="w-full" />
            </li>
          </ul>
        </section>
      </div>
    </section>

    <section class="mt-12">
      <h2 class="flex items-center gap-2 text-2xl font-semibold">
        <AppIcon name="book-open" :size="24" class="text-accent" />
        {{ t('home.systems') }}
      </h2>
      <ul class="mt-4 flex flex-wrap gap-2">
        <li v-for="system in systems" :key="system.id" class="inline-flex items-center gap-1.5 rounded-full border border-line bg-raised px-4 py-1.5 text-sm">
          <AppIcon name="hexagon" :size="14" class="text-accent" />
          {{ systemName(system.names) }}
        </li>
      </ul>
      <a :href="contributingUrl" rel="noopener" class="mt-4 inline-flex min-h-11 items-center gap-1.5 text-accent-ink underline">
        <AppIcon name="plus" :size="16" />
        {{ t('home.missingSystem') }}
      </a>
    </section>
  </main>
</template>
