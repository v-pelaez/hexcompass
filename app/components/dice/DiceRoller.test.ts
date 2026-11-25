import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import DiceRoller from './DiceRoller.vue'

describe('DiceRoller', () => {
  beforeEach(() => window.localStorage.clear())

  it('muestra un error inline con notación inválida', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    await wrapper.get('[data-testid="notation"]').setValue('2d')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('[data-testid="error"]').text()).not.toBe('')
    expect(wrapper.get('[data-testid="notation"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('[data-testid="history"]').exists()).toBe(false)
  })

  it('tira, guarda en el historial con un máximo de 20 y persiste', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    await wrapper.get('[data-testid="notation"]').setValue('2d6+1')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('[data-testid="total"]').text()).toMatch(/^\d+$/)
    for (let i = 0; i < 25; i++) await wrapper.get('[data-testid="quick-d20"]').trigger('click')
    expect(wrapper.findAll('[data-testid="history"] li')).toHaveLength(20)
    const stored = JSON.parse(window.localStorage.getItem('tool-state:diceRoller')!)
    expect(stored.data.history).toHaveLength(20)
  })

  it('ventaja tira 2d20 y marca un dado descartado', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    await wrapper.get('[data-testid="advantage"]').trigger('click')
    expect(wrapper.findAll('[data-testid="die"]')).toHaveLength(2)
    expect(wrapper.findAll('[data-testid="die"].line-through')).toHaveLength(1)
  })
})
