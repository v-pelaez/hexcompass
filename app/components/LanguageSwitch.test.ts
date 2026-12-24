import { afterEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { LOCALE_COOKIE } from '~/utils/rememberedLocale'
import LanguageSwitch from './LanguageSwitch.vue'

describe('LanguageSwitch', () => {
  afterEach(() => {
    useRuntimeConfig().public.publishedLocales = ['en', 'es']
    useCookie<string | null>(LOCALE_COOKIE).value = null
  })

  it('links to both languages when both are published', async () => {
    useRuntimeConfig().public.publishedLocales = ['en', 'es']
    const wrapper = await mountSuspended(LanguageSwitch)
    expect(wrapper.findAll('a').map(link => link.attributes('hreflang'))).toEqual(['en', 'es'])
  })

  it('writes the locale cookie when a language is clicked', async () => {
    const wrapper = await mountSuspended(LanguageSwitch)
    await wrapper.get('a[hreflang="es"]').trigger('click')
    expect(useCookie<string | null>(LOCALE_COOKIE).value).toBe('es')
  })

  it('hides the selector if Spanish is not published', async () => {
    useRuntimeConfig().public.publishedLocales = ['en']
    const wrapper = await mountSuspended(LanguageSwitch)
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('the compact button links to the other language of the same page', async () => {
    const wrapper = await mountSuspended(LanguageSwitch, { props: { compact: true } })
    const link = wrapper.get('a')
    expect(link.text()).toBe('es')
    expect(link.attributes('hreflang')).toBe('es')
    expect(link.attributes('aria-label')).toBe('Ver en español')
    expect(link.attributes('href')).toMatch(/\/es\/?$/)
  })

  it('the compact button does not show if Spanish is not published', async () => {
    useRuntimeConfig().public.publishedLocales = ['en']
    const wrapper = await mountSuspended(LanguageSwitch, { props: { compact: true } })
    expect(wrapper.find('a').exists()).toBe(false)
  })
})
