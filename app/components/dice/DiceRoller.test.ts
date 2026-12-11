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

  it('shows the guide open by default and remembers when it is closed or reopened', async () => {
    const toggle = async (wrapper: Awaited<ReturnType<typeof mountSuspended>>, open: boolean) => {
      const guide = wrapper.get('[data-testid="how-it-works"]')
      ;(guide.element as HTMLDetailsElement).open = open
      await guide.trigger('toggle')
    }
    const isOpen = (wrapper: Awaited<ReturnType<typeof mountSuspended>>) => (wrapper.get('[data-testid="how-it-works"]').element as HTMLDetailsElement).open

    const first = await mountSuspended(DiceRoller)
    expect(isOpen(first)).toBe(true)
    await toggle(first, false)
    expect(window.localStorage.getItem('how-it-works:diceRoller')).toBe('false')
    const second = await mountSuspended(DiceRoller)
    expect(isOpen(second)).toBe(false)
    await toggle(second, true)
    expect(isOpen(await mountSuspended(DiceRoller))).toBe(true)
  })

  it('fills the notation and rolls it when an example is clicked', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    const examples = wrapper.findAll('[data-testid="example"]')
    expect(examples.map(example => example.text())).toEqual(['2d6+3', '4d6kh3', '2d20kh1', '2d20kl1', 'd%'])
    for (const example of examples) {
      await example.trigger('click')
      expect((wrapper.get('[data-testid="notation"]').element as HTMLInputElement).value).toBe(example.text())
      expect(wrapper.find('[data-testid="error"]').exists()).toBe(false)
    }
    expect(wrapper.findAll('[data-testid="history"] li')).toHaveLength(examples.length)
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
