import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Home from '../pages/index.vue'

describe('Home page', () => {
  it('shows every tool in one grid, without category headings', async () => {
    const wrapper = await mountSuspended(Home)
    expect(wrapper.findAll('[data-testid="tool-grid"]')).toHaveLength(1)
    expect(wrapper.findAll('[data-tool]')).toHaveLength(9)
    expect(wrapper.find('#tools h3').exists()).toBe(false)
  })

  it('combines the category and audience filters and reports an empty result', async () => {
    const wrapper = await mountSuspended(Home)
    const shown = () => wrapper.findAll('[data-tool]').map(card => card.attributes('data-tool'))

    await wrapper.get('[data-category="character"]').trigger('click')
    expect(wrapper.get('[data-category="character"]').attributes('aria-pressed')).toBe('true')
    expect(shown()).toEqual(['pointBuy'])

    await wrapper.get('[data-filter="gms"]').trigger('click')
    expect(shown()).toEqual([])
    expect(wrapper.get('[data-testid="no-tools"]').text()).toBe('No tools match these filters.')

    await wrapper.get('[data-category="prep"]').trigger('click')
    expect(shown()).toEqual(['prices', 'encounterDifficulty', 'travelSupplies', 'tableGenerators'])
  })
})
