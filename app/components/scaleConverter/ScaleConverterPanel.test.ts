import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ScaleConverterPanel from './ScaleConverterPanel.vue'
import { parseAmount } from './scaleConverterState'

describe('parseAmount', () => {
  it('acepta decimales y rechaza basura', () => {
    expect(parseAmount('2,5')).toBe(2.5)
    expect(parseAmount('abc')).toBeUndefined()
    expect(parseAmount('-1')).toBeUndefined()
  })
})

describe('ScaleConverterPanel', () => {
  beforeEach(() => window.localStorage.clear())

  it('convierte en vivo a todas las demás unidades', async () => {
    const wrapper = await mountSuspended(ScaleConverterPanel)
    await wrapper.get('[data-testid="value"]').setValue('1')
    await wrapper.get('[data-testid="unit"]').setValue('km')
    expect(wrapper.get('[data-testid="out-m"]').text()).toBe('1,000')
    expect(wrapper.get('[data-testid="out-mi"]').text()).toContain('0.6214')
    expect(wrapper.find('[data-testid="out-km"]').exists()).toBe(false)
  })

  it('muestra error inline con valor inválido', async () => {
    const wrapper = await mountSuspended(ScaleConverterPanel)
    await wrapper.get('[data-testid="value"]').setValue('abc')
    expect(wrapper.get('[data-testid="value-error"]').text()).not.toBe('')
    expect(wrapper.get('[data-testid="value"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('[data-testid="result-empty"]').exists()).toBe(true)
  })

  it('convierte celdas y distancia con presets y cuadrícula propia', async () => {
    const wrapper = await mountSuspended(ScaleConverterPanel)
    await wrapper.get('[data-testid="cells"]').setValue('4')
    expect(wrapper.get('[data-testid="cells-distance"]').text()).toBe('20')
    await wrapper.get('[data-testid="preset"]').setValue('mi6')
    expect(wrapper.get('[data-testid="cells-distance"]').text()).toBe('24')
    await wrapper.get('[data-testid="distance"]').setValue('12')
    await wrapper.get('[data-testid="distance-unit"]').setValue('mi')
    expect(wrapper.get('[data-testid="distance-cells"]').text()).toBe('2')
    await wrapper.get('[data-testid="grid-size"]').setValue('3')
    expect((wrapper.get('[data-testid="preset"]').element as HTMLSelectElement).value).toBe('custom')
    expect(wrapper.get('[data-testid="distance-cells"]').text()).toBe('4')
    await wrapper.get('[data-testid="grid-size"]').setValue('0')
    expect(wrapper.get('[data-testid="grid-error"]').text()).not.toBe('')
  })

  it('persiste el estado', async () => {
    const wrapper = await mountSuspended(ScaleConverterPanel)
    await wrapper.get('[data-testid="value"]').setValue('42')
    await wrapper.get('[data-testid="preset"]').setValue('m15')
    const stored = JSON.parse(window.localStorage.getItem('tool-state:scaleConverter')!)
    expect(stored.data.value).toBe('42')
    expect(stored.data.gridUnit).toBe('m')
  })
})
