import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { DOMWrapper, enableAutoUnmount, flushPromises } from '@vue/test-utils'
import SiteHeader from './SiteHeader.vue'
import { PINNED_TOOLS_KEY } from '~/utils/storageKeys'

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

  it('opens from the Tools button with chips and tools, without About', async () => {
    expect(drawer()).toBeNull()
    const { button } = await openDrawer()
    expect(button.attributes('aria-expanded')).toBe('true')
    const panel = new DOMWrapper(drawer()!)
    expect(panel.attributes('role')).toBe('dialog')
    expect(panel.attributes('aria-modal')).toBe('true')
    expect(panel.findAll('[data-filter]')).toHaveLength(3)
    expect(panel.findAll('li[data-tool]')).toHaveLength(9)
    expect(panel.find('a[href$="/about"]').exists()).toBe(false)
    expect(panel.find('[data-group="pinned"]').exists()).toBe(false)
    expect(panel.find('[hreflang]').exists()).toBe(false)
  })

  it('ends with the GitHub and Discord links that only phones show', async () => {
    await openDrawer()
    const links = [...drawer()!.querySelectorAll('a[href^="http"]')].map(link => new DOMWrapper(link))
    expect(links.map(link => link.text())).toEqual(['Star on GitHub', 'Give us feedback on Discord'])
    expect(drawer()!.querySelector('nav:last-of-type')!.lastElementChild).toBe(links[1]!.element)
    // The foot goes away with them, so no empty strip is left on wider screens
    expect(drawer()!.querySelector('nav:last-of-type')!.classList).toContain('min-[400px]:hidden')
    for (const link of links) {
      expect(link.classes()).toContain('min-[400px]:hidden')
      expect(link.attributes('target')).toBe('_blank')
      expect(link.attributes('rel')).toBe('noopener noreferrer')
    }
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
    const discord = drawer()!.querySelector<HTMLElement>('a[href*="discord.gg"]')!
    press('Tab', true)
    expect(document.activeElement).toBe(discord)
    press('Tab')
    expect(document.activeElement).toBe(close)
  })

  it('skips a hidden link when wrapping the focus', async () => {
    await openDrawer()
    for (const link of drawer()!.querySelectorAll<HTMLElement>('a[href^="http"]')) link.style.display = 'none'
    press('Tab', true)
    const tools = drawer()!.querySelectorAll('li[data-tool]')
    expect(tools[tools.length - 1]!.contains(document.activeElement)).toBe(true)
  })

  it('closes on navigation', async () => {
    await openDrawer()
    await useRouter().push('/about')
    await flushPromises()
    expect(drawer()).toBeNull()
  })

  it('closes on a link to the current page', async () => {
    await openDrawer()
    const href = drawer()!.querySelector('li[data-tool] a[href]')!.getAttribute('href')!
    press('Escape')
    await useRouter().push(href)
    await openDrawer()
    await body().get(`[data-testid="tools-drawer"] a[href="${href}"]`).trigger('click')
    await flushPromises()
    expect(drawer()).toBeNull()
  })

  it('exits pin edit mode on Escape before closing the drawer', async () => {
    window.localStorage.setItem(PINNED_TOOLS_KEY, JSON.stringify({ version: 1, data: { pinned: ['diceRoller', 'pointBuy'] } }))
    await openDrawer()
    await flushPromises()
    const panel = new DOMWrapper(drawer()!)
    expect(panel.find('[data-group="pinned"]').exists()).toBe(true)

    const edit = panel.get('[data-testid="edit-pins"]')
    await edit.trigger('click')
    expect(panel.find('[data-move]').exists()).toBe(true)

    // Escape inside the pinned section leaves edit mode without closing the drawer
    await panel.get('[data-group="pinned"]').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(drawer()).not.toBeNull()
    expect(panel.find('[data-move]').exists()).toBe(false)
    expect(document.activeElement).toBe(edit.element)

    // A second Escape closes the drawer
    press('Escape')
    await flushPromises()
    expect(drawer()).toBeNull()
  })
})
