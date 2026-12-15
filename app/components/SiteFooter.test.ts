import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import SiteFooter from './SiteFooter.vue'

describe('SiteFooter', () => {
  it('links to the Discord invite right after the GitHub source', async () => {
    const wrapper = await mountSuspended(SiteFooter)
    const discord = wrapper.get('a[href="https://discord.gg/VvvW5kneNz"]')
    expect(discord.text()).toBe('Give us feedback on Discord')
    expect(discord.element.parentElement!.previousElementSibling?.textContent).toBe('Source on GitHub')
  })

  it('opens every external link in a new tab', async () => {
    const wrapper = await mountSuspended(SiteFooter)
    const links = wrapper.findAll('a[href^="http"]')
    expect(links).toHaveLength(5)
    for (const link of links) {
      expect(link.attributes('target')).toBe('_blank')
      expect(link.attributes('rel')).toBe('noopener noreferrer')
    }
  })
})
