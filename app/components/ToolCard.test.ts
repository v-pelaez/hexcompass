import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { enableAutoUnmount } from '@vue/test-utils'
import ToolCard from './ToolCard.vue'
import { plannedTools, type PlannedTool } from '~/utils/plannedTools'
import { PINNED_TOOLS_KEY } from '~/utils/storageKeys'

const dice = plannedTools.find(item => item.id === 'diceRoller') as PlannedTool

// Unmounted wrappers let the next test read the storage again
enableAutoUnmount(afterEach)

describe('ToolCard', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['pinned-tools', 'pinned-tools-stored'])
  })

  it('has a single link with name, description and audience', async () => {
    const wrapper = await mountSuspended(ToolCard, { props: { tool: dice } })
    expect(wrapper.findAll('a')).toHaveLength(1)
    expect(wrapper.get('a').attributes('href')).toContain('/dice-roller')
    expect(wrapper.text()).toContain('Dice roller')
    expect(wrapper.get('[data-audience="both"]').text()).toBe('Players and Game Masters')
    expect(wrapper.find('[data-testid="soon-chip"]').exists()).toBe(false)
  })

  it('shows the category and keeps the full description in the title', async () => {
    const wrapper = await mountSuspended(ToolCard, { props: { tool: dice } })
    const description = wrapper.get('[data-testid="description"]')
    expect(description.attributes('title')).toBe('Roll any dice and keep the history.')
    expect(description.classes()).toContain('truncate')
    expect(wrapper.get('[data-testid="category-tag"]').text()).toBe('At the table')
  })

  it('is not a link and shows Coming soon if unavailable', async () => {
    const wrapper = await mountSuspended(ToolCard, { props: { tool: { ...dice, available: false } } })
    expect(wrapper.find('a').exists()).toBe(false)
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.get('[data-testid="soon-chip"]').text()).toBe('Coming soon')
  })

  it('pins and unpins without navigating', async () => {
    const wrapper = await mountSuspended(ToolCard, { props: { tool: dice } })
    const push = vi.spyOn(useRouter(), 'push')
    const button = wrapper.get('button')
    expect(wrapper.find('a button').exists()).toBe(false)
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(button.attributes('aria-label')).toBe('Pin Dice roller')

    await button.trigger('click')
    expect(button.attributes('aria-pressed')).toBe('true')
    expect(button.attributes('aria-label')).toBe('Unpin Dice roller')

    await button.trigger('click')
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(push).not.toHaveBeenCalled()
    push.mockRestore()
  })

  it('explains the limit when no more tools can be pinned', async () => {
    const ids = plannedTools.slice(0, 9).map(item => item.id)
    window.localStorage.setItem(PINNED_TOOLS_KEY, JSON.stringify({ version: 1, data: { pinned: ids } }))
    const wrapper = await mountSuspended(ToolCard, { props: { tool: { ...dice, id: 'extra' } } })
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('button').attributes('aria-pressed')).toBe('false')
    expect(wrapper.get('[data-testid="pin-limit"]').text()).toContain('up to 9 tools')
  })
})
