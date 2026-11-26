import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import TravelPlanner from './TravelPlanner.vue'

const mountFor = (systemId: string) => mountSuspended(TravelPlanner, { props: { systemId } })

describe('TravelPlanner', () => {
  beforeEach(() => window.localStorage.clear())

  it('calcula días, raciones y agua en un perfil SRD', async () => {
    const wrapper = await mountFor('dnd5e-2014')
    await wrapper.get('[data-testid="leg-distance"]').setValue('60')
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('3')
    expect(wrapper.get('[data-testid="rations"]').text()).toBe('12')
    expect(wrapper.get('[data-testid="water"]').text()).toBe('12')
    expect(wrapper.findAll('[data-testid="timeline-day"]')).toHaveLength(3)
    expect(wrapper.find('[data-testid="rules"]').exists()).toBe(false)
  })

  it('añade, reordena y quita tramos actualizando resultado y cronología', async () => {
    const wrapper = await mountFor('dnd5e-2014')
    await wrapper.get('[data-testid="leg-distance"]').setValue('24')
    await wrapper.get('[data-testid="add-leg"]').trigger('click')
    const distances = () => wrapper.findAll('[data-testid="leg-distance"]')
    await distances()[1]!.setValue('48')
    await wrapper.findAll('[data-testid="leg-terrain"]')[1]!.setValue('difficult')
    // 24 mi = 1 día; 48 mi difíciles = 4 días
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('5')
    await wrapper.findAll('[data-testid="leg-up"]')[1]!.trigger('click')
    expect((distances()[0]!.element as HTMLInputElement).value).toBe('48')
    expect(wrapper.get('[data-testid="timeline"]').text()).toContain('1')
    await wrapper.findAll('[data-testid="leg-remove"]')[0]!.trigger('click')
    expect(wrapper.findAll('[data-testid="leg"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('1')
  })

  it('agnostic permite editar ritmos y raciones; los perfiles SRD no', async () => {
    const wrapper = await mountFor('agnostic')
    await wrapper.get('[data-testid="leg-distance"]').setValue('48')
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('2')
    await wrapper.get('[data-testid="rule-pace-normal"]').setValue('12')
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('4')
    await wrapper.get('[data-testid="rule-rations"]').setValue('2')
    expect(wrapper.get('[data-testid="rations"]').text()).toBe('32')
  })

  it('un tramo con ritmo propio cambia los días sin tocar el ritmo del grupo', async () => {
    const wrapper = await mountFor('dnd5e-2014')
    await wrapper.get('[data-testid="leg-distance"]').setValue('36')
    // Ritmo normal (24 mi/día): 36 mi = 1,5 días -> 2 días
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('2')
    await wrapper.get('[data-testid="leg-pace"]').setValue('slow')
    // Ritmo lento (18 mi/día): 36 mi = 2 días
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('2')
    await wrapper.get('[data-testid="leg-pace"]').setValue('fast')
    // Ritmo rápido (30 mi/día): 36 mi = 1,2 días -> 2 días; con 60 mi, 2 días frente a 3 con el ritmo normal
    await wrapper.get('[data-testid="leg-distance"]').setValue('60')
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('2')
    await wrapper.get('[data-testid="leg-pace"]').setValue('')
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('3')
  })

  it('las etiquetas de los campos de un tramo no repiten "Tramo N"', async () => {
    const wrapper = await mountFor('dnd5e-2014')
    const labels = wrapper.findAll('[data-testid="leg"] label').map(label => label.text())
    expect(labels.some(text => /leg|tramo/i.test(text))).toBe(false)
    expect(wrapper.get('[data-testid="leg"]').attributes('role')).toBe('group')
  })

  it('persiste el estado y lo restablece', async () => {
    const wrapper = await mountFor('dnd5e-2024')
    await wrapper.get('[data-testid="leg-distance"]').setValue('30')
    const stored = JSON.parse(window.localStorage.getItem('tool-state:travel:dnd5e-2024')!)
    expect(stored.data.legs[0].distance).toBe(30)
    const again = await mountFor('dnd5e-2024')
    expect((again.get('[data-testid="leg-distance"]').element as HTMLInputElement).value).toBe('30')
  })

  it('muestra error con horas fuera de rango', async () => {
    const wrapper = await mountFor('agnostic')
    await wrapper.get('[data-testid="hours"]').setValue('30')
    expect(wrapper.find('[data-testid="result-error"]').exists()).toBe(true)
  })
})
