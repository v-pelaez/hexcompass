<script setup lang="ts">
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from '~/utils/rememberedLocale'

// EN | ES selector; with `compact` it is a single button to the other published language
defineProps<{ compact?: boolean }>()

const { t, locale, locales } = useI18n()
const switchLocalePath = useSwitchLocalePath()
const published = useRuntimeConfig().public.publishedLocales as string[]
const alternate = useAlternateLocale()

// Remember the choice so the next visit to the site root opens in that language
const localeCookie = useCookie<string | null>(LOCALE_COOKIE, {
  maxAge: LOCALE_COOKIE_MAX_AGE,
  path: useRuntimeConfig().app.baseURL,
  sameSite: 'lax',
})
const remember = (code: string) => {
  localeCookie.value = code
}

const items = computed(() =>
  locales.value.flatMap(item => (typeof item === 'string' || !published.includes(item.code) ? [] : [{ code: item.code, name: item.name ?? item.code }])),
)
</script>

<template>
  <NuxtLink
    v-if="compact && alternate.available.value"
    :to="alternate.path.value"
    :lang="alternate.code.value"
    :hreflang="alternate.code.value"
    :aria-label="t(`language.view.${alternate.code.value}`)"
    data-testid="language-compact"
    class="flex size-11 items-center justify-center gap-1.5 rounded-lg border border-line text-sm font-medium uppercase hover:bg-panel md:w-auto md:px-3"
    @click="remember(alternate.code.value)"
  >
    <AppIcon name="language" :size="18" class="hidden md:block" />
    {{ alternate.code.value }}
  </NuxtLink>
  <nav v-else-if="!compact && items.length > 1" :aria-label="t('language.label')" class="flex items-center gap-2">
    <AppIcon name="language" :size="18" class="text-muted" />
    <div class="flex items-center rounded-lg border border-line text-sm">
      <NuxtLink
        v-for="item in items"
        :key="item.code"
        :to="switchLocalePath(item.code)"
        :lang="item.code"
        :hreflang="item.code"
        :aria-label="item.name"
        :aria-current="item.code === locale ? 'true' : undefined"
        class="flex min-h-11 items-center px-3 uppercase first:rounded-l-lg last:rounded-r-lg lg:min-h-8"
        :class="item.code === locale ? 'border border-line bg-panel font-semibold text-accent-ink' : 'text-muted hover:text-fg'"
        @click="remember(item.code)"
      >
        {{ item.code }}
      </NuxtLink>
    </div>
  </nav>
</template>
