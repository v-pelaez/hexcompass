import { LOCALE_COOKIE, rootRedirectLocale } from '~/utils/rememberedLocale'

// The site is static, so the root page is prerendered in the default language and the stored
// choice (or browser language on first visit) can only be applied in the browser. Only the root
// route is ever redirected
export default defineNuxtPlugin((nuxtApp) => {
  const stored = useCookie<string | null>(LOCALE_COOKIE).value

  nuxtApp.hook('app:mounted', () => {
    const { defaultLocale } = nuxtApp.$i18n
    const published = (useRuntimeConfig().public.publishedLocales as string[] | undefined) ?? []
    const locales = published.length ? published : [defaultLocale]
    const browserLocales = navigator.languages?.length
      ? navigator.languages
      : (navigator.language ? [navigator.language] : [])
    const target = rootRedirectLocale({
      path: useRoute().path,
      stored,
      defaultLocale,
      locales,
      browserLocales,
    })
    if (target) void navigateTo(useLocalePath()('/', target as typeof defaultLocale), { replace: true })
  })
})
