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

  it('shows the portrait as a circle', async () => {
    const wrapper = await mountSuspended(About)
    const portrait = wrapper.get('[data-testid="author-portrait"]')
    expect(portrait.classes()).toEqual(expect.arrayContaining(['size-28', 'rounded-full', 'object-cover']))
    expect(portrait.attributes('width')).toBe('256')
    expect(portrait.attributes('height')).toBe('382')
  })

  it('introduces the author as a full-stack developer', async () => {
    const wrapper = await mountSuspended(About)
    const author = wrapper.get('#author').text()
    expect(author).toContain('Full-stack TypeScript developer and game master.')
    expect(wrapper.text().toLowerCase()).not.toContain('frontend')
  })

  it('opens every external link in a new tab', async () => {
    const wrapper = await mountSuspended(About)
    for (const link of wrapper.findAll('a[href^="http"]')) {
      expect(link.attributes('target')).toBe('_blank')
      expect(link.attributes('rel')).toBe('noopener noreferrer')
    }
  })

  it('attributes Newsreader and DM Sans under SIL OFL-1.1', async () => {
    const wrapper = await mountSuspended(About)
    const licenses = wrapper.get('#licenses').text()
    expect(licenses).toContain('Newsreader')
    expect(licenses).toContain('DM Sans')
    expect(licenses).toContain('SIL Open Font License 1.1')
  })
})
