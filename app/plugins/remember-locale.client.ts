import { LOCALE_COOKIE, rootRedirectLocale } from '~/utils/rememberedLocale'

// The site is static, so the root page is prerendered in the default language and the stored
// choice (or browser language on first visit) can only be applied in the browser. Only the root
// route is ever redirected
export default defineNuxtPlugin((nuxtApp) => {
  const stored = useCookie<string | null>(LOCALE_COOKIE).value

  // Not on app:mounted: on a prerendered page opened with a query or a hash, Nuxt's router removes it
  // and restores it with its own navigation once the page resolves, cancelling any earlier one
  nuxtApp.hooks.hookOnce('app:suspense:resolve', () => {
    const { defaultLocale } = nuxtApp.$i18n
    const published = (useRuntimeConfig().public.publishedLocales as string[] | undefined) ?? []
    const locales = published.length ? published : [defaultLocale]
    const browserLocales = navigator.languages?.length
      ? navigator.languages
      : (navigator.language ? [navigator.language] : [])
    const router = useRouter()
    const { path, query, hash } = router.currentRoute.value
    const target = rootRedirectLocale({ path, stored, defaultLocale, locales, browserLocales })
    // Not navigateTo: it does nothing while the restoring navigation is running its middleware
    // Returned so that later hooks, such as the analytics one, run after the redirect. A failed redirect
    // must not stop them: the router reports its own errors
    if (target) return router.replace({ path: useLocalePath()('/', target as typeof defaultLocale), query, hash }).then(() => {}, () => {})
  })
})
