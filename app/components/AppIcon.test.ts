import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import AppIcon from './AppIcon.vue'

const names = [...Object.keys(lucideIcons), 'github'] as IconName[]

describe('AppIcon', () => {
  it.each(names)('%s se pinta como svg aria-hidden', async (name) => {
    const wrapper = await mountSuspended(AppIcon, { props: { name } })
    const svg = wrapper.get('svg')
    expect(svg.attributes('aria-hidden')).toBe('true')
    expect(svg.attributes('width')).toBe('20')
  })

  it('github pinta la marca rellena', async () => {
    const wrapper = await mountSuspended(AppIcon, { props: { name: 'github' } })
    expect(wrapper.get('svg').attributes('fill')).toBe('currentColor')
    expect(wrapper.find('path').exists()).toBe(true)
  })

  it('respeta size, stroke-width y class', async () => {
    const wrapper = await mountSuspended(AppIcon, { props: { name: 'dice', size: 32 }, attrs: { class: 'text-accent' } })
    const svg = wrapper.get('svg')
    expect(svg.attributes('width')).toBe('32')
    expect(svg.attributes('stroke-width')).toBe('2')
    expect(svg.classes()).toContain('text-accent')
  })

  it('un nombre desconocido es un error de tipos', () => {
    // @ts-expect-error nombre fuera de IconName
    const bad: IconName = 'no-existe'
    expect(bad).toBe('no-existe')
  })
})
