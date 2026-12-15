import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import AppIcon from './AppIcon.vue'

const names = [...Object.keys(lucideIcons), 'github', 'discord'] as IconName[]

describe('AppIcon', () => {
  it.each(names)('%s renders as an aria-hidden svg', async (name) => {
    const wrapper = await mountSuspended(AppIcon, { props: { name } })
    const svg = wrapper.get('svg')
    expect(svg.attributes('aria-hidden')).toBe('true')
    expect(svg.attributes('width')).toBe('20')
  })

  it.each(['github', 'discord'] as const)('%s renders the filled mark', async (name) => {
    const wrapper = await mountSuspended(AppIcon, { props: { name } })
    expect(wrapper.get('svg').attributes('fill')).toBe('currentColor')
    expect(wrapper.find('path').exists()).toBe(true)
  })

  it('respects size, stroke-width and class', async () => {
    const wrapper = await mountSuspended(AppIcon, { props: { name: 'dice', size: 32 }, attrs: { class: 'text-accent' } })
    const svg = wrapper.get('svg')
    expect(svg.attributes('width')).toBe('32')
    expect(svg.attributes('stroke-width')).toBe('2')
    expect(svg.classes()).toContain('text-accent')
  })

  it('an unknown name is a type error', () => {
    // @ts-expect-error name outside IconName
    const bad: IconName = 'does-not-exist'
    expect(bad).toBe('does-not-exist')
  })
})
