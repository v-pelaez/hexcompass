import { describe, expect, it } from 'vitest'
import { rootRedirectLocale } from './rememberedLocale'

const base = { defaultLocale: 'en', locales: ['en', 'es'] }

describe('rootRedirectLocale', () => {
  it('redirects the site root to the stored non-default locale', () => {
    expect(rootRedirectLocale({ ...base, path: '/', stored: 'es' })).toBe('es')
  })

  it('stays put on a first visit with nothing stored', () => {
    expect(rootRedirectLocale({ ...base, path: '/', stored: undefined })).toBeNull()
    expect(rootRedirectLocale({ ...base, path: '/', stored: null })).toBeNull()
  })

  it('stays put when the stored locale is the default or unknown', () => {
    expect(rootRedirectLocale({ ...base, path: '/', stored: 'en' })).toBeNull()
    expect(rootRedirectLocale({ ...base, path: '/', stored: 'fr' })).toBeNull()
  })

  it('never redirects any other route', () => {
    expect(rootRedirectLocale({ ...base, path: '/dice-roller', stored: 'es' })).toBeNull()
    expect(rootRedirectLocale({ ...base, path: '/5e-2024/point-buy-calculator', stored: 'es' })).toBeNull()
    expect(rootRedirectLocale({ ...base, path: '/es', stored: 'es' })).toBeNull()
  })
})
