import { toValue, type MaybeRefOrGetter } from 'vue'
import { siteConfig } from '~~/site.config'
import { systems } from '~/utils/systems'

interface PageSeoOptions {
  // i18n keys of the page title and description (used as fallback templates when toolKey + systemId are set)
  titleKey: string
  descriptionKey: string
  // Optional tool key (under `tools.<toolKey>.seo`) and reactive system id for system-scoped tool routes
  toolKey?: string
  systemId?: MaybeRefOrGetter<string>
  // The title message already names the brand through {brand}, so no suffix is added (home page)
  titleHasBrand?: boolean
}

// Default static OG image, served under the base path
const OG_IMAGE_PATH = 'og-default.png'
const OG_IMAGE_TYPE = 'image/png'
const OG_IMAGE_WIDTH = 1200
const OG_IMAGE_HEIGHT = 630

// Absolute URL of a router path; the home page has no trailing slash (same as the canonical)
function absoluteUrl(path: string): string {
  const root = `${siteConfig.siteUrl}${siteConfig.basePath}`.replace(/\/$/, '')
  return path === '/' ? root : `${root}${path}`
}

// Sets the page's title, description, canonical, hreflang, OG and Twitter tags in one line
export function usePageSeo({ titleKey, descriptionKey, toolKey, systemId, titleHasBrand = false }: PageSeoOptions): void {
  const { t, te, locale, locales, defaultLocale } = useI18n()
  const switchLocalePath = useSwitchLocalePath()
  const published = useRuntimeConfig().public.publishedLocales as string[]
  const imageUrl = absoluteUrl(`/${OG_IMAGE_PATH}`)

  function resolveSystemSeo(kind: 'title' | 'description'): string | undefined {
    if (!toolKey || systemId === undefined) return undefined
    const id = toValue(systemId)
    const specificKey = `tools.${toolKey}.seo.systems.${id}.${kind}`
    if (te(specificKey)) return t(specificKey)
    const profile = systems.find((item) => item.id === id)
    const systemName = (locale.value === 'es' ? profile?.names.es : undefined) ?? profile?.names.en ?? id
    return t(kind === 'title' ? titleKey : descriptionKey, { system: systemName })
  }

  // Built here rather than with a global titleTemplate, which would repeat the brand on the home page
  const title = () => {
    if (titleHasBrand) return t(titleKey, { brand: siteConfig.brandName })
    const resolved = resolveSystemSeo('title') ?? t(titleKey)
    return `${resolved} · ${siteConfig.brandName}`
  }
  const description = () => resolveSystemSeo('description') ?? t(descriptionKey)

  useSeoMeta({
    title,
    description,
    ogTitle: title,
    ogDescription: description,
    ogImage: imageUrl,
    ogImageType: OG_IMAGE_TYPE,
    ogImageWidth: OG_IMAGE_WIDTH,
    ogImageHeight: OG_IMAGE_HEIGHT,
    twitterCard: 'summary_large_image',
    twitterTitle: title,
    twitterDescription: description,
    twitterImage: imageUrl,
  })

  // hreflang with the short language code and x-default pointing to the default language
  useHead({
    // Replaces the "%s | site name" template of @nuxtjs/seo: the title above is already complete
    titleTemplate: '%s',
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
