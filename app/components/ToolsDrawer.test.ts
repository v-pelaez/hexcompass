import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { DOMWrapper, enableAutoUnmount, flushPromises } from '@vue/test-utils'
import SiteHeader from './SiteHeader.vue'

enableAutoUnmount(afterEach)

// The drawer is teleported to the body, out of the wrapper
const body = () => new DOMWrapper(document.body)
const drawer = () => document.querySelector<HTMLElement>('[data-testid="tools-drawer"]')

function press(key: string, shiftKey = false) {
  document.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, cancelable: true }))
}

async function openDrawer(trigger = 'tools-trigger') {
  const wrapper = await mountSuspended(SiteHeader, { attachTo: document.body })
  const button = wrapper.get(`[data-testid="${trigger}"]`)
  await button.trigger('click')
  return { wrapper, button }
}

describe('ToolsDrawer', () => {
  beforeEach(async () => {
    window.localStorage.clear()
    clearNuxtState(['pinned-tools', 'pinned-tools-stored'])
    await useRouter().push('/')
  })

  it('opens from the Tools button with chips, tools and About at the end', async () => {
    expect(drawer()).toBeNull()
    const { button } = await openDrawer()
    expect(button.attributes('aria-expanded')).toBe('true')
    const panel = new DOMWrapper(drawer()!)
    expect(panel.attributes('role')).toBe('dialog')
    expect(panel.attributes('aria-modal')).toBe('true')
    expect(panel.findAll('[data-filter]')).toHaveLength(3)
    expect(panel.findAll('li[data-tool]')).toHaveLength(9)
    expect(panel.find('a[href$="/about"]').exists()).toBe(true)
    // About closes the drawer, after the list and below a top border
    const links = [...drawer()!.querySelectorAll('a[href]')]
    expect(links.at(-1)?.getAttribute('href')).toMatch(/\/about$/)
    expect(links.at(-1)?.closest('nav')?.className).toContain('border-t')
    expect(panel.find('[data-group="pinned"]').exists()).toBe(false)
    expect(panel.find('[hreflang]').exists()).toBe(false)
    expect(panel.find('a[href*="github.com"]').exists()).toBe(false)
  })

  it('moves focus inside, locks scroll and undoes both on Escape', async () => {
    const { button } = await openDrawer()
    expect(document.activeElement).toBe(body().get('[data-testid="drawer-close"]').element)
    expect(document.documentElement.style.overflow).toBe('hidden')

    press('Escape')
    await flushPromises()
    expect(drawer()).toBeNull()
    expect(document.documentElement.style.overflow).toBe('')
    expect(document.activeElement).toBe(button.element)
    expect(button.attributes('aria-expanded')).toBe('false')
  })

  it.each(['drawer-backdrop', 'drawer-close'])('closes on a click on %s', async (target) => {
    const { button } = await openDrawer()
    await body().get(`[data-testid="${target}"]`).trigger('click')
    expect(drawer()).toBeNull()
    expect(document.activeElement).toBe(button.element)
  })

  it('keeps Tab inside the panel', async () => {
    await openDrawer()
    const close = body().get('[data-testid="drawer-close"]').element
    const about = drawer()!.querySelector<HTMLElement>('a[href$="/about"]')!
    press('Tab', true)
    expect(document.activeElement).toBe(about)
    press('Tab')
    expect(document.activeElement).toBe(close)
  })

  it('closes on navigation', async () => {
    await openDrawer()
    await useRouter().push('/about')
    await flushPromises()
    expect(drawer()).toBeNull()
  })

  it('closes on a link to the current page', async () => {
    await useRouter().push('/about')
    await openDrawer()
    await body().get('[data-testid="tools-drawer"] a[href$="/about"]').trigger('click')
    await flushPromises()
    expect(drawer()).toBeNull()
  })
})
