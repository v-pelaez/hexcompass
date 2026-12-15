import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import About from '../pages/about.vue'

describe('About page', () => {
  it('shows the portrait with its credit and the Discord link', async () => {
    const wrapper = await mountSuspended(About)
    const portrait = wrapper.get('[data-testid="author-portrait"]')
    expect(portrait.attributes('src')).toMatch(/author-portrait.*\.webp/)
    expect(portrait.attributes('alt')).toContain('hooded figure')
    expect(wrapper.get('a[href="https://www.instagram.com/pablotosart/"]').text()).toBe('Portrait by Pablo Torres')
    expect(wrapper.get('a[href="https://discord.gg/VvvW5kneNz"]').text()).toBe('Give us feedback on Discord')
  })

  it('opens every external link in a new tab', async () => {
    const wrapper = await mountSuspended(About)
    for (const link of wrapper.findAll('a[href^="http"]')) {
      expect(link.attributes('target')).toBe('_blank')
      expect(link.attributes('rel')).toBe('noopener noreferrer')
    }
  })
})
