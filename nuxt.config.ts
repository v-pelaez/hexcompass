import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { siteConfig } from './site.config'
import { buildPrerenderRoutes, buildSitemapEntries, publishedLocales } from './scripts/site-routes'

const prerenderRoutes = buildPrerenderRoutes()
// Raíz absoluta del sitio sin barra final
const siteRoot = `${siteConfig.siteUrl}${siteConfig.basePath}`.replace(/\/$/, '')
const absolute = (path: string) => `${siteRoot}${path === '/' ? '' : path}`

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  modules: ['@nuxt/eslint', '@nuxtjs/i18n', '@nuxtjs/color-mode', '@nuxtjs/seo'],
  css: ['~/assets/css/main.css'],
  app: {
    // La base viene de site.config.ts para que todas las rutas y assets cuelguen de ella
    baseURL: siteConfig.basePath,
    head: {
      title: siteConfig.brandName,
      meta: [
        { name: 'theme-color', content: '#FAFAF9', media: '(prefers-color-scheme: light)' },
        { name: 'theme-color', content: '#020617', media: '(prefers-color-scheme: dark)' },
      ],
      // Los href no heredan baseURL automáticamente: se anteponen con la base del sitio
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: `${siteConfig.basePath}favicon.svg` },
        { rel: 'icon', sizes: '32x32', href: `${siteConfig.basePath}favicon.ico` },
        { rel: 'apple-touch-icon', href: `${siteConfig.basePath}apple-touch-icon.png` },
      ],
    },
  },
  nitro: {
    // Páginas fijas y rutas de herramientas; el sitemap lista solo lo generado
    prerender: { routes: prerenderRoutes, crawlLinks: false },
  },
  i18n: {
    // Inglés por defecto sin prefijo; español bajo /es/ con slugs localizados
    strategy: 'prefix_except_default',
    defaultLocale: 'en',
    locales: [
      { code: 'en', language: 'en-US', name: 'English', file: 'en.json' },
      { code: 'es', language: 'es-ES', name: 'Español', file: 'es.json' },
    ],
    langDir: 'locales',
    // Nunca se redirige por el idioma del navegador
    detectBrowserLanguage: false,
    customRoutes: 'meta',
    vueI18n: './i18n.config.ts',
  },
  colorMode: {
    // Sin sufijo: la clase `dark` en <html> coincide con el @custom-variant de Tailwind
    classSuffix: '',
    preference: 'system',
    fallback: 'light',
    storageKey: 'color-mode',
  },
  site: {
    url: siteConfig.siteUrl,
    name: siteConfig.brandName,
    indexable: siteConfig.indexable,
  },
  // OG estática (public/og-default.svg): la generación dinámica exige un navegador en la build
  ogImage: { enabled: false },
  // Módulos del paquete que no aplican a un sitio estático sin servidor
  linkChecker: { enabled: false },
  aiReady: { enabled: false },
  skewProtection: { enabled: false },
  // Un único sitemap con exactamente las rutas prerenderizadas
  sitemap: {
    xsl: false,
    autoI18n: false,
    excludeAppSources: true,
    // URLs absolutas con la base ya incluida: con rutas relativas el módulo duplica la base
    urls: buildSitemapEntries().map((entry) => ({
      loc: absolute(entry.path),
      alternatives: entry.alternates.map((alt) => ({ hreflang: alt.hreflang, href: absolute(alt.path) })),
    })),
  },
  // robots.txt solo de referencia: el real vive en la raíz del dominio del portfolio, porque los
  // buscadores solo leen /robots.txt en la raíz y este sitio cuelga de una subruta. El módulo se
  // niega a generarlo con base URL, así que se escribe a mano en el hook de abajo. El módulo
  // sigue emitiendo la meta robots por página según `site.indexable`.
  robots: { robotsTxt: false },
  hooks: {
    'nitro:build:public-assets': (nitro) => {
      const lines = siteConfig.indexable
        ? ['User-agent: *', 'Allow: /', `Sitemap: ${siteConfig.siteUrl}${siteConfig.basePath}sitemap.xml`]
        : ['User-agent: *', 'Disallow: /']
      writeFileSync(join(nitro.options.output.publicDir, 'robots.txt'), `${lines.join('\n')}\n`)
    },
  },
  runtimeConfig: {
    public: { publishedLocales: publishedLocales() },
  },
  typescript: { strict: true },
  vite: {
    plugins: [tailwindcss()],
  },
})
