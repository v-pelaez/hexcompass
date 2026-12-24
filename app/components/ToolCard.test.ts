import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ToolCard from './ToolCard.vue'
import { plannedTools, type PlannedTool } from '~/utils/plannedTools'

const dice = plannedTools.find(item => item.id === 'diceRoller') as PlannedTool

describe('ToolCard', () => {
  it('renders a single link with display title, two-line description, quiet metadata and no pin button', async () => {
    const wrapper = await mountSuspended(ToolCard, { props: { tool: dice } })
    expect(wrapper.findAll('a')).toHaveLength(1)
    expect(wrapper.get('a').attributes('href')).toContain('/dice-roller')
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.find('[data-testid="pin-toggle"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="pin-limit"]').exists()).toBe(false)

    const title = wrapper.get('.font-display')
    expect(title.text()).toBe('Dice roller')

    const description = wrapper.get('[data-testid="description"]')
    expect(description.attributes('title')).toBe('Roll any dice and keep the history.')
    expect(description.classes()).toContain('line-clamp-2')
    expect(description.classes()).not.toContain('truncate')

    const audience = wrapper.get('[data-audience="both"]')
    const category = wrapper.get('[data-testid="category-tag"]')
    expect(audience.text()).toBe('Players and Game Masters')
    expect(category.text()).toBe('At the table')
    expect(audience.classes()).not.toContain('border')
    expect(category.classes()).not.toContain('border')
    expect(wrapper.find('[data-testid="soon-chip"]').exists()).toBe(false)
  })

  it('is not a link and shows Coming soon if unavailable', async () => {
    const wrapper = await mountSuspended(ToolCard, { props: { tool: { ...dice, available: false } } })
    expect(wrapper.find('a').exists()).toBe(false)
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.get('[data-testid="soon-chip"]').text()).toBe('Coming soon')
  })
})
