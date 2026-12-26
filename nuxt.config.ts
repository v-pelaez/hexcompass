import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { siteConfig } from './site.config'
import { buildLegacyToolRedirects, buildPrerenderRoutes, buildSitemapEntries, publishedLocales } from './scripts/site-routes'

const prerenderRoutes = buildPrerenderRoutes()
const legacyRedirects = buildLegacyToolRedirects()
// Absolute site root without a trailing slash
const siteRoot = `${siteConfig.siteUrl}${siteConfig.basePath}`.replace(/\/$/, '')
const absolute = (path: string) => `${siteRoot}${path === '/' ? '' : path}`

// The runtime files of the 3D dice (physics binary and default theme) are served straight from the
// package, so they do not depend on an install script, which `ignore-scripts=true` would skip
const diceBoxDir = fileURLToPath(new URL('./node_modules/@3d-dice/dice-box/', import.meta.url))
// The MIT license asks for its notice to travel with every copy. Public assets are whole folders,
// so it gets one of its own rather than exposing the package root
const diceBoxLicenseDir = fileURLToPath(new URL('./node_modules/.cache/dice-box-license/', import.meta.url))
mkdirSync(diceBoxLicenseDir, { recursive: true })
copyFileSync(join(diceBoxDir, 'LICENSE'), join(diceBoxLicenseDir, 'LICENSE'))

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  modules: ['@nuxt/eslint', '@nuxtjs/i18n', '@nuxtjs/color-mode', '@nuxtjs/seo'],
  css: ['~/assets/css/main.css'],
  app: {
    // The base comes from site.config.ts so that every route and asset hangs from it
    baseURL: siteConfig.basePath,
    head: {
      title: siteConfig.brandName,
      meta: [
        { name: 'theme-color', content: '#f4eee1', media: '(prefers-color-scheme: light)' },
        { name: 'theme-color', content: '#23201b', media: '(prefers-color-scheme: dark)' },
      ],
      // hrefs do not inherit baseURL automatically: the site base is prepended
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: `${siteConfig.basePath}favicon.svg` },
        { rel: 'icon', sizes: '32x32', href: `${siteConfig.basePath}favicon.ico` },
        { rel: 'apple-touch-icon', href: `${siteConfig.basePath}apple-touch-icon.png` },
      ],
    },
  },
  // Only in production builds, so that development and tests never load it
  $production: {
    app: {
      head: {
        script: [{
          src: siteConfig.analytics.scriptUrl,
          // async, not defer: deferred scripts share an ordered queue with Nuxt's entry module, so a slow or
          // silent statistics server would keep the app from starting
          async: true,
          'data-website-id': siteConfig.analytics.websiteId,
          // The script sends nothing on any other host, such as a local preview
          'data-domains': new URL(siteConfig.siteUrl).hostname,
          // Umami counts a view on every URL change: without this, jumping between sections (and Nuxt
          // dropping and restoring the `#section` on arrival) would add extra views
          'data-exclude-hash': 'true',
          // Likewise for the query, which Nuxt drops and restores on arrival. Campaign tags are not recorded
          'data-exclude-search': 'true',
        }],
      },
    },
  },
  nitro: {
    // Both hang from app.baseURL
    publicAssets: [
      // fallthrough lets a file that is not in this folder be looked up in the next one (dev server)
      { baseURL: '/dice-box', dir: join(diceBoxDir, 'dist/assets'), fallthrough: true },
      { baseURL: '/dice-box', dir: diceBoxLicenseDir },
    ],
    // Fixed pages, tool routes and the redirects from former paths; the sitemap only lists the pages
    prerender: { routes: [...prerenderRoutes, ...legacyRedirects.map((redirect) => redirect.from)], crawlLinks: false },
  },
  // Prerendered as HTML pages with a meta refresh, since the host is static. The target is used
  // verbatim, so it needs the base path
  routeRules: Object.fromEntries(legacyRedirects.map(({ from, to }) =>
    [from, { redirect: { to: `${siteConfig.basePath}${to.slice(1)}`, statusCode: 301 as const } }])),
  i18n: {
    // English by default without prefix; Spanish under /es/ with localized slugs
    strategy: 'prefix_except_default',
    defaultLocale: 'en',
    locales: [
      { code: 'en', language: 'en-US', name: 'English', file: 'en.json' },
      { code: 'es', language: 'es-ES', name: 'Español', file: 'es.json' },
    ],
    langDir: 'locales',
    // Disable automatic redirect on all routes; site-root detection and remembered choice live in plugins/remember-locale.client.ts
    detectBrowserLanguage: false,
    customRoutes: 'meta',
    vueI18n: './i18n.config.ts',
  },
  colorMode: {
    // No suffix: the `dark` class on <html> matches Tailwind's @custom-variant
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
  // Static OG image (public/og-default.svg): dynamic generation requires a browser at build time
  ogImage: { enabled: false },
  // Modules of the package that do not apply to a static site without a server
  linkChecker: { enabled: false },
  aiReady: { enabled: false },
  skewProtection: { enabled: false },
  // A single sitemap with exactly the prerendered routes
  sitemap: {
    xsl: false,
    autoI18n: false,
    excludeAppSources: true,
    // Absolute URLs with the base already included: with relative paths the module duplicates the base
    urls: buildSitemapEntries().map((entry) => ({
      loc: absolute(entry.path),
      alternatives: entry.alternates.map((alt) => ({ hreflang: alt.hreflang, href: absolute(alt.path) })),
    })),
  },
  // robots.txt for reference only: the real one lives at the root of the portfolio domain, because
  // search engines only read /robots.txt at the root and this site hangs from a subpath. The module
  // refuses to generate it with a base URL, so it is written by hand in the hook below. The module
  // still emits the per-page robots meta according to `site.indexable`.
  robots: { robotsTxt: false },
  hooks: {
    // Dynamic imports get a prefetch hint by default, which would download the 3D dice engine for
    // everyone. It is only for players who switch 3D dice on
    'build:manifest': (manifest) => {
      for (const chunk of Object.values(manifest)) {
        chunk.dynamicImports = chunk.dynamicImports?.filter(key => !key.includes('@3d-dice/dice-box'))
      }
    },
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
