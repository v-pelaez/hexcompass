import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import InitiativeTracker from './InitiativeTracker.vue'
import { toolStateKey } from '~/utils/storageKeys'
import { parseInteger } from './initiativeState'

describe('parseInteger', () => {
  it('accepts integers and rejects everything else', () => {
    expect(parseInteger('14')).toBe(14)
    expect(parseInteger('-2')).toBe(-2)
    expect(parseInteger('1.5')).toBeUndefined()
    expect(parseInteger('')).toBeUndefined()
  })
})

describe('InitiativeTracker', () => {
  beforeEach(() => window.localStorage.clear())

  async function addOne(wrapper: Awaited<ReturnType<typeof mountSuspended>>, name: string, init: string, hp = '') {
    await wrapper.get('[data-testid="name"]').setValue(name)
    await wrapper.get('[data-testid="initiative"]').setValue(init)
    await wrapper.get('[data-testid="hp-input"]').setValue(hp)
    await wrapper.get('form').trigger('submit')
  }

  it('explains the tool and splits the form from the turn order', async () => {
    const wrapper = await mountSuspended(InitiativeTracker)
    expect(wrapper.find('[data-testid="how-it-works"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="add-section"] h2').text()).toBe('Add combatant')
    expect(wrapper.find('[data-testid="add-section"] form').exists()).toBe(true)
    expect(wrapper.get('[data-testid="order-section"] h2').text()).toBe('Turn order & conditions')
    expect(wrapper.find('[data-testid="order-section"] [data-testid="empty"]').exists()).toBe(true)
  })

  it('shows one help tip per list for hit points and condition rounds', async () => {
    const wrapper = await mountSuspended(InitiativeTracker)
    await addOne(wrapper, 'Elf', '18')
    await addOne(wrapper, 'Goblin', '8', '10')
    await addOne(wrapper, 'Orc', '5', '15')

    expect(wrapper.findAll('[data-testid="hp-help"]')).toHaveLength(1)
    expect(wrapper.find('[data-testid="combatant-c2"] [data-testid="hp-help"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="hp-help"] [role="tooltip"]').text()).toContain('below 0')
    expect(wrapper.findAll('[data-testid="rounds-help"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="rounds-help"] [role="tooltip"]').text()).toContain('clears at 0')
  })

  it('sorts, advances turns, applies damage and conditions, and persists', async () => {
    const wrapper = await mountSuspended(InitiativeTracker)
    await addOne(wrapper, 'Goblin', '8', '10')
    await addOne(wrapper, 'Elf', '18')
    const names = () => wrapper.findAll('[data-testid="combatant-name"]').map(n => n.text())
    expect(names()).toEqual(['Elf', 'Goblin'])

    await wrapper.get('[data-testid="next-turn"]').trigger('click')
    expect(wrapper.get('[data-testid="combatant-c2"]').attributes('data-active')).toBe('true')

    await wrapper.get('[data-testid="amount-c1"]').setValue('25')
    await wrapper.get('[data-testid="damage-c1"]').trigger('click')
    expect(wrapper.get('[data-testid="combatant-c1"] [data-testid="hp"]').text()).toContain('0 / 10')

    await wrapper.get('[data-testid="condition-c1"]').setValue('poisoned')
    await wrapper.get('[data-testid="rounds-c1"]').setValue('2')
    await wrapper.get('[data-testid="add-condition-c1"]').trigger('click')
    await wrapper.get('[data-testid="custom-c1"]').setValue('Hex')
    await wrapper.get('[data-testid="add-condition-c1"]').trigger('click')
    const chips = wrapper.get('[data-testid="combatant-c1"]').findAll('[data-testid="chip"]').map(c => c.text())
    expect(chips[0]).toContain('Poisoned')
    expect(chips[0]).toContain('2')
    expect(chips[1]).toContain('Hex')

    await wrapper.get('[data-testid="next-turn"]').trigger('click')
    await wrapper.get('[data-testid="next-turn"]').trigger('click')
    expect(wrapper.get('[data-testid="round"]').text()).toContain('2')
    expect(wrapper.get('[data-testid="combatant-c1"]').text()).toContain('1')

    const stored = JSON.parse(window.localStorage.getItem(toolStateKey('initiativeConditions', undefined))!)
    expect(stored.data.combatants).toHaveLength(2)
    expect(stored.data.round).toBe(2)
  })
})

describe('InitiativeTracker section guidance and transitions', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('renders a single consolidated subtitle per section without duplicate guide hints', async () => {
    const wrapper = await mountSuspended(InitiativeTracker)
    expect(wrapper.findAll('[data-testid="guide-hint"]')).toHaveLength(0)
    expect(wrapper.get('[data-testid="add-section"]').text()).toContain('Add each combatant')
    expect(wrapper.get('[data-testid="order-section"]').text()).toContain('Press Next turn')
  })

  it('applies motion-safe transitions and active ring styling on combatant rows', async () => {
    const wrapper = await mountSuspended(InitiativeTracker)
    await wrapper.get('[data-testid="name"]').setValue('Aria')
    await wrapper.get('[data-testid="initiative"]').setValue('18')
    await wrapper.get('[data-testid="add"]').trigger('submit')
    const row = wrapper.get('[data-testid="combatant-c1"]')
    expect(row.classes()).toContain('motion-safe:transition-[background-color,border-color,box-shadow]')
    expect(row.classes()).not.toContain('ring-accent')
    await wrapper.get('[data-testid="next-turn"]').trigger('click')
    expect(row.classes()).toContain('ring-accent')
  })
})
