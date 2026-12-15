import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import SiteHeader from './SiteHeader.vue'

describe('SiteHeader', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('publishes its height as a CSS variable while mounted', async () => {
    const resized = new Map<Element, () => void>()
    vi.stubGlobal('ResizeObserver', class {
      constructor(private callback: () => void) {}
      observe(element: Element) { resized.set(element, this.callback) }
      unobserve() {}
      disconnect() {}
    })
    const height = () => document.documentElement.style.getPropertyValue('--header-height')

    const wrapper = await mountSuspended(SiteHeader)
    const header = wrapper.get('header').element as HTMLElement
    Object.defineProperty(header, 'offsetHeight', { configurable: true, value: 129 })
    resized.get(header)?.()
    expect(height()).toBe('129px')

    wrapper.unmount()
    expect(height()).toBe('')
  })

  it('starts with the Tools button, before the brand', async () => {
    const wrapper = await mountSuspended(SiteHeader)
    const first = wrapper.get('header > div').element.firstElementChild
    expect(first?.getAttribute('data-testid')).toBe('tools-trigger')
    expect(first?.getAttribute('aria-label')).toBe('Tools')
    expect(first?.getAttribute('title')).toBe('Tools')
    expect(first?.textContent?.trim()).toBe('')
    expect(first?.nextElementSibling?.tagName).toBe('A')
    expect(wrapper.find('[data-testid="menu-trigger"]').exists()).toBe(false)
  })

  it('shows the GitHub link as an icon with an accessible name and a tooltip', async () => {
    const wrapper = await mountSuspended(SiteHeader)
    const link = wrapper.get('a[href*="github.com"]')
    expect(link.attributes('aria-label')).toBe('Star on GitHub')
    expect(link.attributes('title')).toBe('Star on GitHub')
    expect(link.text()).toBe('')
    // Phones get it in the Tools drawer instead
    expect(link.classes()).toEqual(expect.arrayContaining(['hidden', 'min-[400px]:flex']))
  })
})
