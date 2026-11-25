import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import EncounterCalculator from './EncounterCalculator.vue'
import profile2014 from '~~/data/systems/dnd5e-2014.json'
import type { EncounterRules } from '~~/core/encounter'

const props = { systemId: 'dnd5e-2014', rules: profile2014.encounter as EncounterRules, systems: [{ id: 'dnd5e-2014', names: { en: 'D&D 2014' } }] }

describe('EncounterCalculator', () => {
  beforeEach(() => window.localStorage.clear())

  it('sin enemigos muestra el estado vacío', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    expect(wrapper.find('[data-testid="encounter-none"]').exists()).toBe(true)
  })

  it('calcula la dificultad y persiste el estado', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await wrapper.get('[data-testid="add-enemy"]').trigger('click')
    await wrapper.get('#enc-ecount-0').setValue(4)
    await wrapper.get('#enc-cr-0').setValue('2')
    expect(wrapper.get('[data-testid="total-xp"]').text()).toBe('1,800')
    expect(wrapper.get('[data-testid="multiplier"]').text()).toBe('×2')
    const stored = JSON.parse(window.localStorage.getItem('tool-state:encounter:dnd5e-2014')!)
    expect(stored.data.enemies[0]).toMatchObject({ cr: '2', count: 4 })
  })
})
