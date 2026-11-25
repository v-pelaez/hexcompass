import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import LanguageBanner from './LanguageBanner.vue'

function setBrowserLanguages(languages: string[]) {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages)
}

describe('LanguageBanner', () => {
  afterEach(() => {
    useRuntimeConfig().public.publishedLocales = ['en', 'es']
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('ofrece español a un navegador en español y se queda descartada', async () => {
    useRuntimeConfig().public.publishedLocales = ['en', 'es']
    setBrowserLanguages(['es-ES'])
    const wrapper = await mountSuspended(LanguageBanner)
    await nextTick()
    expect(wrapper.find('[data-testid="language-banner"]').exists()).toBe(true)

    await wrapper.get('[data-testid="language-banner-dismiss"]').trigger('click')
    expect(wrapper.find('[data-testid="language-banner"]').exists()).toBe(false)

    const again = await mountSuspended(LanguageBanner)
    await nextTick()
    expect(again.find('[data-testid="language-banner"]').exists()).toBe(false)
  })

  it('no aparece si el navegador está en el idioma de la página', async () => {
    setBrowserLanguages(['en-US'])
    const wrapper = await mountSuspended(LanguageBanner)
    await nextTick()
    expect(wrapper.find('[data-testid="language-banner"]').exists()).toBe(false)
  })

  it('no ofrece un idioma que no está publicado', async () => {
    useRuntimeConfig().public.publishedLocales = ['en']
    setBrowserLanguages(['es-ES'])
    const wrapper = await mountSuspended(LanguageBanner)
    await nextTick()
    expect(wrapper.find('[data-testid="language-banner"]').exists()).toBe(false)
  })
})
