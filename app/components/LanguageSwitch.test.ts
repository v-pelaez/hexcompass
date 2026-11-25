import { afterEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import LanguageSwitch from './LanguageSwitch.vue'

describe('LanguageSwitch', () => {
  afterEach(() => {
    useRuntimeConfig().public.publishedLocales = ['en', 'es']
  })

  it('enlaza a los dos idiomas cuando ambos están publicados', async () => {
    useRuntimeConfig().public.publishedLocales = ['en', 'es']
    const wrapper = await mountSuspended(LanguageSwitch)
    expect(wrapper.findAll('a').map(link => link.attributes('hreflang'))).toEqual(['en', 'es'])
  })

  it('oculta el selector si el español no está publicado', async () => {
    useRuntimeConfig().public.publishedLocales = ['en']
    const wrapper = await mountSuspended(LanguageSwitch)
    expect(wrapper.find('a').exists()).toBe(false)
  })
})
