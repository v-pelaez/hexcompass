import { describe, expect, it } from 'vitest'
import { rootRedirectLocale } from './rememberedLocale'

const base = { defaultLocale: 'en', locales: ['en', 'es'] }

describe('rootRedirectLocale', () => {
  it('redirects the site root to the stored non-default locale', () => {
    expect(rootRedirectLocale({ ...base, path: '/', stored: 'es' })).toBe('es')
    expect(rootRedirectLocale({ ...base, path: '/', stored: 'es', browserLocales: ['en-US'] })).toBe('es')
  })

  it('keeps the default locale when explicitly stored, even on a Spanish browser', () => {
    expect(rootRedirectLocale({ ...base, path: '/', stored: 'en' })).toBeNull()
    expect(rootRedirectLocale({ ...base, path: '/', stored: 'en', browserLocales: ['es-ES'] })).toBeNull()
  })

  it('redirects to the first matching browser language when no cookie is stored', () => {
    expect(rootRedirectLocale({ ...base, path: '/', stored: null, browserLocales: ['es-ES', 'en'] })).toBe('es')
    expect(rootRedirectLocale({ ...base, path: '/', stored: undefined, browserLocales: ['fr-FR', 'es-MX'] })).toBe('es')
  })

  it('stays put when no cookie is stored and browser prefers default or unsupported languages', () => {
    expect(rootRedirectLocale({ ...base, path: '/', stored: undefined })).toBeNull()
    expect(rootRedirectLocale({ ...base, path: '/', stored: null })).toBeNull()
    expect(rootRedirectLocale({ ...base, path: '/', stored: null, browserLocales: ['en-US', 'es-ES'] })).toBeNull()
    expect(rootRedirectLocale({ ...base, path: '/', stored: null, browserLocales: ['fr-FR'] })).toBeNull()
  })

  it('falls back to browserLocales when the stored cookie is unknown', () => {
    expect(rootRedirectLocale({ ...base, path: '/', stored: 'fr' })).toBeNull()
    expect(rootRedirectLocale({ ...base, path: '/', stored: 'fr', browserLocales: ['es-ES'] })).toBe('es')
    expect(rootRedirectLocale({ ...base, path: '/', stored: 'fr', browserLocales: ['en-US'] })).toBeNull()
  })

  it('never redirects to an unpublished locale from either cookie or browser', () => {
    const onlyDefault = { defaultLocale: 'en', locales: ['en'] }
    expect(rootRedirectLocale({ ...onlyDefault, path: '/', stored: 'es', browserLocales: ['es-ES'] })).toBeNull()
    expect(rootRedirectLocale({ ...onlyDefault, path: '/', stored: null, browserLocales: ['es-ES', 'en-US'] })).toBeNull()
  })

  it('never redirects any non-root route', () => {
    expect(rootRedirectLocale({ ...base, path: '/dice-roller', stored: 'es', browserLocales: ['es-ES'] })).toBeNull()
    expect(rootRedirectLocale({ ...base, path: '/es/tirador-de-dados', stored: 'en', browserLocales: ['en-US'] })).toBeNull()
    expect(rootRedirectLocale({ ...base, path: '/5e-2024/point-buy-calculator', stored: null, browserLocales: ['es-ES'] })).toBeNull()
    expect(rootRedirectLocale({ ...base, path: '/about', stored: null, browserLocales: ['es-ES'] })).toBeNull()
    expect(rootRedirectLocale({ ...base, path: '/es', stored: 'es', browserLocales: ['es-ES'] })).toBeNull()
  })
})
