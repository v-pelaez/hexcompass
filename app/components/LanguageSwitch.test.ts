import { afterEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import LanguageSwitch from './LanguageSwitch.vue'

describe('LanguageSwitch', () => {
  afterEach(() => {
    useRuntimeConfig().public.publishedLocales = ['en', 'es']
  })

  it('enlaza a los dos idiomas cuando ambos estÃ¡n publicados', async () => {
    useRuntimeConfig().public.publishedLocales = ['en', 'es']
    const wrapper = await mountSuspended(LanguageSwitch)
    expect(wrapper.findAll('a').map(link => link.attributes('hreflang'))).toEqual(['en', 'es'])
  })

  it('oculta el selector si el espaÃ±ol no estÃ¡ publicado', async () => {
    useRuntimeConfig().public.publishedLocales = ['en']
    const wrapper = await mountSuspended(LanguageSwitch)
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('el botón compacto enlaza al otro idioma de la misma página', async () => {
    const wrapper = await mountSuspended(LanguageSwitch, { props: { compact: true } })
    const link = wrapper.get('a')
    expect(link.text()).toBe('es')
    expect(link.attributes('hreflang')).toBe('es')
    expect(link.attributes('aria-label')).toBe('Ver en espaÃ±ol')
    expect(link.attributes('href')).toMatch(/\/es\/?$/)
  })

  it('el botón compacto no aparece si el espaÃ±ol no está publicado', async () => {
    useRuntimeConfig().public.publishedLocales = ['en']
    const wrapper = await mountSuspended(LanguageSwitch, { props: { compact: true } })
    expect(wrapper.find('a').exists()).toBe(false)
  })
})
