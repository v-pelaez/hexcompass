import { TransitionGroup } from 'vue'
import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Home from '../pages/index.vue'

describe('Home page', () => {
  it('shows every tool in one grid, without category headings or pin buttons', async () => {
    const wrapper = await mountSuspended(Home)
    const grid = wrapper.get('[data-testid="tool-grid"]')
    expect(grid.attributes('tag')).toBe('ul')
    expect(grid.attributes('name')).toBe('tool-grid')
    expect(wrapper.getComponent(TransitionGroup).props('moveClass')).toContain('motion-safe:')
    expect(wrapper.findAll('[data-tool]')).toHaveLength(9)
    expect(wrapper.find('#tools h3').exists()).toBe(false)
    expect(wrapper.find('[data-testid="pin-toggle"]').exists()).toBe(false)
  })

  it('differentiates the audience segmented filter from the category underline tabs', async () => {
    const wrapper = await mountSuspended(Home)
    const allCategory = wrapper.get('[data-category="all"]')
    expect(allCategory.text()).toBe('All categories')
    expect(allCategory.attributes('aria-pressed')).toBe('true')
    expect(allCategory.classes()).toEqual(expect.arrayContaining(['border-b-2', 'border-accent', 'text-accent-ink']))
    expect(allCategory.element.parentElement?.classList).toContain('overflow-x-auto')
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
