import { siteConfig } from '~~/site.config'

interface PageSeoOptions {
  // Claves i18n del título y la descripción de la página
  titleKey: string
  descriptionKey: string
}

// Imagen OG estática por defecto, servida bajo la ruta base
const OG_IMAGE_PATH = 'og-default.svg'

// URL absoluta de una ruta del router; la portada no lleva barra final (igual que la canónica)
function absoluteUrl(path: string): string {
  const root = `${siteConfig.siteUrl}${siteConfig.basePath}`.replace(/\/$/, '')
  return path === '/' ? root : `${root}${path}`
}

// Fija en una línea título, descripción, canónica, hreflang, OG y Twitter de la página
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

  // hreflang con el código corto del idioma y x-default apuntando al idioma por defecto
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
