// Returns the other published language, its name and the path of the current page in that language
export function useAlternateLocale() {
  const { locale, locales } = useI18n()
  const switchLocalePath = useSwitchLocalePath()
  const config = useRuntimeConfig()

  // Only prerendered languages; the others would return 404
  const published = computed(() => config.public.publishedLocales as string[])

  const alternate = computed(() =>
    locales.value.find(item => typeof item !== 'string' && item.code !== locale.value && published.value.includes(item.code)),
  )

  const available = computed(() => typeof alternate.value === 'object')
  const code = computed(() => (typeof alternate.value === 'object' ? alternate.value.code : ''))
  const name = computed(() => (typeof alternate.value === 'object' ? (alternate.value.name ?? alternate.value.code) : ''))
  const path = computed(() => (typeof alternate.value === 'object' ? switchLocalePath(alternate.value.code) : ''))

  return { available, code, name, path }
}
