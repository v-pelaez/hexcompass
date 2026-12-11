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
})
