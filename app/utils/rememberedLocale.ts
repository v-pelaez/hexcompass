// Name of the cookie that remembers the language the visitor chose with the language switch
export const LOCALE_COOKIE = 'hc-locale'

// One year, in seconds
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

interface RootRedirectInput {
  // Route path without the site base, as the router reports it ('/' is the site root)
  path: string
  // Locale code stored in the cookie, if any
  stored: string | null | undefined
  defaultLocale: string
  locales: readonly string[]
  // Preferred languages reported by the browser (e.g. navigator.languages)
  browserLocales?: readonly string[]
}

// The locale to send the visitor to, or null to stay where they are. Only the site root redirects,
// so a shared link always keeps its own language; a valid stored cookie overrides the browser language
export function rootRedirectLocale({ path, stored, defaultLocale, locales, browserLocales }: RootRedirectInput): string | null {
  if (path !== '/') return null
  if (stored && locales.includes(stored)) {
    return stored === defaultLocale ? null : stored
  }
  for (const tag of browserLocales ?? []) {
    const primary = tag.split('-')[0]?.toLowerCase()
    if (primary && locales.includes(primary)) {
      return primary === defaultLocale ? null : primary
    }
  }
  return null
}
