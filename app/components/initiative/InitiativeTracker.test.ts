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
