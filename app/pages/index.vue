<script setup lang="ts">
import { externalLinkAttrs } from '~/utils/links'
import { catalogueTools, type CategoryFilterValue } from '~/utils/plannedTools'

const { t, locale } = useI18n()

usePageSeo({ titleKey: 'home.metaTitle', descriptionKey: 'home.lead', titleHasBrand: true })
// nuxt-schema-org emits the WebSite JSON-LD (name and URL from site.config) on every page, including the home page

const kicker = [
  { key: 'free', icon: 'heart' },
  { key: 'open', icon: 'code' },
  { key: 'any', icon: 'hexagon' },
] as const

// Grid filters: not saved, both always start on "All"
const audience = ref<ToolFilterValue>('all')
const category = ref<CategoryFilterValue>('all')
const tools = computed(() => catalogueTools(audience.value, category.value))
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

    <section id="tools" class="mt-8">
      <h2 class="flex items-center gap-2 text-2xl font-semibold">
        <AppIcon name="tools" :size="24" class="text-accent" />
        {{ t('home.allTools') }}
      </h2>
      <div class="mt-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <ToolFilter v-model="audience" :counts="counts" />
        <CategoryFilter v-model="category" />
      </div>
      <div aria-live="polite">
        <TransitionGroup
          v-if="tools.length"
          tag="ul"
          name="tool-grid"
          class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          move-class="motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out"
          enter-active-class="motion-safe:transition-[opacity,transform] motion-safe:duration-200 motion-safe:ease-out"
          leave-active-class="motion-safe:transition-[opacity,transform] motion-safe:duration-150 motion-safe:ease-in"
          enter-from-class="motion-safe:opacity-0 motion-safe:scale-95"
          leave-to-class="motion-safe:opacity-0 motion-safe:scale-95"
          data-testid="tool-grid"
        >
          <li v-for="item in tools" :key="item.id" class="flex min-w-0">
            <ToolCard :tool="item" class="w-full" />
          </li>
        </TransitionGroup>
        <p v-else class="mt-4 rounded-xl border border-dashed border-line bg-panel px-4 py-7 text-center text-muted" data-testid="no-tools">{{ t('home.noTools') }}</p>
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
      <a :href="contributingUrl" v-bind="externalLinkAttrs" class="mt-4 inline-flex min-h-11 items-center gap-1.5 text-accent-ink underline">
        <AppIcon name="plus" :size="16" />
        {{ t('home.missingSystem') }}
      </a>
    </section>
  </main>
</template>
