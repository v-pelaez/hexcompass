import { siteConfig } from '~~/site.config'

interface PageSeoOptions {
  // i18n keys of the page title and description
  titleKey: string
  descriptionKey: string
}

// Default static OG image, served under the base path
const OG_IMAGE_PATH = 'og-default.svg'

// Absolute URL of a router path; the home page has no trailing slash (same as the canonical)
function absoluteUrl(path: string): string {
  const root = `${siteConfig.siteUrl}${siteConfig.basePath}`.replace(/\/$/, '')
  return path === '/' ? root : `${root}${path}`
}

// Sets the page's title, description, canonical, hreflang, OG and Twitter tags in one line
export function usePageSeo({ titleKey, descriptionKey }: PageSeoOptions): void {
  const { t, locales, defaultLocale } = useI18n()
  const switchLocalePath = useSwitchLocalePath()
  const published = useRuntimeConfig().public.publishedLocales as string[]
  const imageUrl = absoluteUrl(`/${OG_IMAGE_PATH}`)
  const title = () => t(titleKey)
  const description = () => t(descriptionKey)

  useSeoMeta({
    title,
    description,
    ogTitle: title,
    ogDescription: description,
    ogImage: imageUrl,
    twitterCard: 'summary_large_image',
    twitterTitle: title,
    twitterDescription: description,
    twitterImage: imageUrl,
  })

  // hreflang with the short language code and x-default pointing to the default language
  useHead({
    link: () => {
      const alternates = locales.value
        .filter((locale) => published.includes(locale.code))
        .map((locale) => ({ code: locale.code, href: absoluteUrl(switchLocalePath(locale.code)) }))
      const fallback = alternates.find((alternate) => alternate.code === defaultLocale)
      return [
        ...alternates.map((alternate) => ({ rel: 'alternate' as const, hreflang: alternate.code, href: alternate.href })),
        ...(fallback ? [{ rel: 'alternate' as const, hreflang: 'x-default', href: fallback.href }] : []),
      ]
    },
  })
}
