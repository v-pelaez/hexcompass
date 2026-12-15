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
}

// The locale to send the visitor to, or null to stay where they are. Only the site root redirects,
// so a shared link always keeps its own language; the browser language is never consulted
export function rootRedirectLocale({ path, stored, defaultLocale, locales }: RootRedirectInput): string | null {
  if (path !== '/') return null
  if (!stored || stored === defaultLocale || !locales.includes(stored)) return null
  return stored
}
