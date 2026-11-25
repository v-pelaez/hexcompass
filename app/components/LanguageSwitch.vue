<script setup lang="ts">
const { t, locale, locales } = useI18n()
const switchLocalePath = useSwitchLocalePath()
const published = useRuntimeConfig().public.publishedLocales as string[]

const items = computed(() =>
  locales.value.flatMap(item => (typeof item === 'string' || !published.includes(item.code) ? [] : [{ code: item.code, name: item.name ?? item.code }])),
)
</script>

<template>
  <nav v-if="items.length > 1" :aria-label="t('language.label')" class="flex items-center rounded-lg border border-line text-sm">
    <NuxtLink
      v-for="item in items"
      :key="item.code"
      :to="switchLocalePath(item.code)"
      :lang="item.code"
      :hreflang="item.code"
      :aria-label="item.name"
      :aria-current="item.code === locale ? 'true' : undefined"
      class="flex min-h-11 items-center px-3 uppercase first:rounded-l-lg last:rounded-r-lg lg:min-h-8"
      :class="item.code === locale ? 'bg-panel font-semibold text-accent' : 'text-muted hover:text-fg'"
    >
      {{ item.code }}
    </NuxtLink>
  </nav>
</template>
