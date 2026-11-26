import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ToolCard from './ToolCard.vue'
import { plannedTools, type PlannedTool } from '~/utils/plannedTools'

const dice = plannedTools.find(item => item.id === 'diceRoller') as PlannedTool

describe('ToolCard', () => {
  it('es un único enlace con nombre, descripción y audiencia', async () => {
    const wrapper = await mountSuspended(ToolCard, { props: { tool: dice } })
    expect(wrapper.element.tagName).toBe('A')
    expect(wrapper.attributes('href')).toContain('/dice-roller')
    expect(wrapper.text()).toContain('Dice roller')
    expect(wrapper.get('[data-audience="both"]').text()).toBe('Players & GMs')
    expect(wrapper.find('[data-testid="soon-chip"]').exists()).toBe(false)
  })

  it('si no está disponible no es enlace y muestra Coming soon', async () => {
    const wrapper = await mountSuspended(ToolCard, { props: { tool: { ...dice, available: false } } })
    expect(wrapper.element.tagName).not.toBe('A')
    expect(wrapper.get('[data-testid="soon-chip"]').text()).toBe('Coming soon')
  })
})
