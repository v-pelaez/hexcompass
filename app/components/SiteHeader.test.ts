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

  it('puts About first in the right-hand controls, before the language switch', async () => {
    const wrapper = await mountSuspended(SiteHeader)
    const about = wrapper.get('[data-testid="header-about"]')
    const controls = wrapper.get('[data-testid="header-controls"]').element
    expect(controls.firstElementChild?.firstElementChild).toBe(about.element)
    expect(about.attributes('href')).toMatch(/\/about$/)
    expect(about.attributes('target')).toBeUndefined()
    // Nothing is left next to the logo
    expect(wrapper.findAll('a[href$="/about"]')).toHaveLength(1)
  })

  it('keeps a named navigation landmark around About', async () => {
    const wrapper = await mountSuspended(SiteHeader)
    const nav = wrapper.get('[data-testid="header-controls"] > nav')
    expect(nav.attributes('aria-label')).toBe('Main navigation')
    expect(nav.find('[data-testid="header-about"]').exists()).toBe(true)
  })

  it('narrows the controls below 360px so the brand is not cut, keeping their height', async () => {
    const wrapper = await mountSuspended(SiteHeader)
    const controls = wrapper.get('[data-testid="header-controls"]')
    expect(controls.classes()).toEqual(expect.arrayContaining(['max-[360px]:[&>a]:w-9', 'max-[360px]:[&>button]:w-9']))
    const about = wrapper.get('[data-testid="header-about"]')
    expect(about.classes()).toEqual(expect.arrayContaining(['size-11', 'max-[360px]:w-9']))
  })

  it('shows About as a named icon below lg and as text from lg up', async () => {
    const wrapper = await mountSuspended(SiteHeader)
    const about = wrapper.get('[data-testid="header-about"]')
    expect(about.attributes('aria-label')).toBe('About')
    expect(about.attributes('title')).toBe('About')
    expect(about.classes()).toContain('size-11')
    expect(about.classes()).not.toContain('border')
    expect(about.get('svg').classes()).toContain('lg:hidden')
    expect(about.get('span').text()).toBe('About')
    expect(about.get('span').classes()).toEqual(expect.arrayContaining(['hidden', 'lg:inline']))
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

  it('shows the Discord invite next to GitHub, with the same style', async () => {
    const wrapper = await mountSuspended(SiteHeader)
    const github = wrapper.get('a[href*="github.com"]')
    const discord = wrapper.get('a[href="https://discord.gg/VvvW5kneNz"]')
    expect(github.element.nextElementSibling).toBe(discord.element)
    expect(discord.attributes('aria-label')).toBe('Give us feedback on Discord')
    expect(discord.attributes('title')).toBe('Give us feedback on Discord')
    expect(discord.classes()).toEqual(github.classes())
  })

  it('opens every external link in a new tab', async () => {
    const wrapper = await mountSuspended(SiteHeader)
    const links = wrapper.findAll('a[href^="http"]')
    expect(links).toHaveLength(2)
    for (const link of links) {
      expect(link.attributes('target')).toBe('_blank')
      expect(link.attributes('rel')).toBe('noopener noreferrer')
    }
  })

  it('renders a single row without a hotbar and rotates the brand mark only when motion is allowed', async () => {
    const wrapper = await mountSuspended(SiteHeader)
    expect(wrapper.find('[data-testid="hotbar"]').exists()).toBe(false)
    expect(wrapper.findAll('header > div')).toHaveLength(1)
    const brand = wrapper.get('header > div > a')
    expect(brand.classes()).toEqual(expect.arrayContaining(['group', 'font-display']))
    expect(brand.get('svg').classes()).toEqual(expect.arrayContaining([
      'motion-safe:transition-transform',
      'motion-safe:group-hover:rotate-12',
      'motion-safe:group-focus-visible:rotate-12',
    ]))
  })
})
