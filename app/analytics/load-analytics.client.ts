import { siteConfig } from '~~/site.config'

// Registered only in production builds (see nuxt.config.ts). The script is added here, not in the static
// head, because Umami counts a view as soon as it runs: on arrival at `/` that could be before the language
// redirect, which would then count a second one
export default defineNuxtPlugin({
  name: 'load-analytics',
  // Its hook must be registered after the one in remember-locale, which redirects: hooks run in that order,
  // each waiting for the previous one
  enforce: 'post',
  setup(nuxtApp) {
    nuxtApp.hooks.hookOnce('app:suspense:resolve', () => {
      const script = document.createElement('script')
      script.src = siteConfig.analytics.scriptUrl
      // A slow or silent statistics server must not hold anything back
      script.async = true
      const attributes = {
        'data-website-id': siteConfig.analytics.websiteId,
        // The script sends nothing on any other host, such as a local preview
        'data-domains': new URL(siteConfig.siteUrl).hostname,
        // Umami counts a view on every URL change: without this, jumping between sections (and Nuxt
        // dropping and restoring the `#section` on arrival) would add extra views
        'data-exclude-hash': 'true',
        // Likewise for the query, which Nuxt drops and restores on arrival. Campaign tags are not recorded
        'data-exclude-search': 'true',
      }
      for (const [name, value] of Object.entries(attributes)) script.setAttribute(name, value)
      document.head.append(script)
    })
  },
})
