import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import DiceRoller from './DiceRoller.vue'

describe('DiceRoller', () => {
  beforeEach(() => window.localStorage.clear())

  it('shows an inline error for invalid notation', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    await wrapper.get('[data-testid="notation"]').setValue('2d')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('[data-testid="error"]').text()).not.toBe('')
    expect(wrapper.get('[data-testid="notation"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('[data-testid="history"]').exists()).toBe(false)
  })

  it('rolls, saves to a history of at most 20 and persists', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    await wrapper.get('[data-testid="notation"]').setValue('2d6+1')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('[data-testid="total"]').text()).toMatch(/^\d+$/)
    for (let i = 0; i < 25; i++) await wrapper.get('[data-testid="quick-d20"]').trigger('click')
    expect(wrapper.findAll('[data-testid="history"] li')).toHaveLength(20)
    const stored = JSON.parse(window.localStorage.getItem('tool-state:diceRoller')!)
    expect(stored.data.history).toHaveLength(20)
  })

  it('advantage rolls 2d20 and marks one dropped die', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    await wrapper.get('[data-testid="advantage"]').trigger('click')
    expect(wrapper.findAll('[data-testid="die"]')).toHaveLength(2)
    expect(wrapper.findAll('[data-testid="die"][data-state="dropped"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="die"] .sr-only').text()).toMatch(/^d20: \d+/)
  })

  it('re-creates the result on an identical roll, inside the same live region', async () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const wrapper = await mountSuspended(DiceRoller)
    const quick = wrapper.get('[data-testid="quick-d20"]')
    await quick.trigger('click')
    const region = wrapper.get('[data-testid="result-card"]').element
    const first = wrapper.get('[data-testid="die"]').element
    const total = wrapper.get('[data-testid="total"]').text()
    await quick.trigger('click')
    expect(wrapper.get('[data-testid="total"]').text()).toBe(total)
    expect(wrapper.get('[data-testid="die"]').element).not.toBe(first)
    expect(wrapper.get('[data-testid="result-card"]').element).toBe(region)
    random.mockRestore()
  })
})
