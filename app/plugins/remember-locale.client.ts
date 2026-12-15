import { LOCALE_COOKIE, rootRedirectLocale } from '~/utils/rememberedLocale'

// The site is static, so the root page is prerendered in the default language and the stored
// choice can only be applied in the browser. Only the root route is ever redirected
export default defineNuxtPlugin((nuxtApp) => {
  const stored = useCookie<string | null>(LOCALE_COOKIE).value
  if (!stored) return

  nuxtApp.hook('app:mounted', () => {
    const { defaultLocale, localeCodes } = nuxtApp.$i18n
    const target = rootRedirectLocale({
      path: useRoute().path,
      stored,
      defaultLocale,
      locales: unref(localeCodes),
    })
    if (target) void navigateTo(useLocalePath()('/', target as typeof defaultLocale), { replace: true })
  })
})
