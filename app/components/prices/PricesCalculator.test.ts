import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import PricesCalculator from './PricesCalculator.vue'
import { parseNumber } from './priceState'

describe('parseNumber', () => {
  it('acepta decimales y rechaza basura', () => {
    expect(parseNumber('2.5')).toBe(2.5)
    expect(parseNumber('2,5')).toBe(2.5)
    expect(parseNumber('abc')).toBeUndefined()
    expect(parseNumber('-3')).toBeUndefined()
    expect(parseNumber('')).toBeUndefined()
  })
})

describe('PricesCalculator', () => {
  beforeEach(() => window.localStorage.clear())

  it('actualiza compra, venta y desglose en vivo', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    expect(wrapper.get('[data-testid="buy"]').text()).toContain('100')
    expect(wrapper.get('[data-testid="sell"]').text()).toContain('50')
    await wrapper.get('[data-testid="base"]').setValue('200')
    expect(wrapper.get('[data-testid="buy"]').text()).toContain('200')
    await wrapper.get('[data-testid="option-settlement-size-hamlet"]').setValue(true)
    expect(wrapper.get('[data-testid="buy"]').text()).toContain('240')
    expect(wrapper.get('[data-testid="breakdown"]').text()).toContain('1.2')
    await wrapper.get('[data-testid="sell-ratio"]').setValue('0.25')
    expect(wrapper.get('[data-testid="sell"]').text()).toContain('40')
    await wrapper.get('[data-testid="step"]').setValue('10')
    expect(wrapper.get('[data-testid="buy"]').text()).toContain('240')
  })

  it('muestra error inline con un precio base inválido', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    await wrapper.get('[data-testid="base"]').setValue('abc')
    expect(wrapper.get('[data-testid="base-error"]').text()).not.toBe('')
    expect(wrapper.get('[data-testid="base"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('[data-testid="buy"]').exists()).toBe(false)
  })

  it('persiste el estado', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    await wrapper.get('[data-testid="base"]').setValue('42')
    await wrapper.get('[data-testid="currency"]').setValue('sp')
    const stored = JSON.parse(window.localStorage.getItem('tool-state:prices')!)
    expect(stored.data.base).toBe('42')
    expect(stored.data.currency).toBe('sp')
  })
})

describe('PricesCalculator: explicaciones y modificadores propios', () => {
  beforeEach(() => window.localStorage.clear())

  it('explica cada grupo y muestra los multiplicadores de cada opción', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    for (const id of ['settlement-size', 'scarcity', 'demand', 'at-war', 'trade-route-closed', 'local-reputation']) {
      expect(wrapper.get(`[data-testid="help-${id}"]`).text().length).toBeGreaterThan(20)
    }
    expect(wrapper.get('[data-testid="option-settlement-size-hamlet"]').element.closest('label')!.textContent).toContain('×1.2')
    expect(wrapper.text()).not.toContain('Settlement size')
  })

  it('un modificador propio válido entra en el precio y en el desglose', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    await wrapper.get('[data-testid="add-custom"]').trigger('click')
    await wrapper.get('[data-testid="custom-name"]').setValue('Guild discount')
    await wrapper.get('[data-testid="custom-buy"]').setValue('0.9')
    await wrapper.get('[data-testid="custom-sell"]').setValue('1.1')
    expect(wrapper.get('[data-testid="buy"]').text()).toContain('90')
    expect(wrapper.get('[data-testid="sell"]').text()).toContain('55')
    expect(wrapper.get('[data-testid="breakdown"]').text()).toContain('Guild discount')
    const stored = JSON.parse(window.localStorage.getItem('tool-state:prices')!)
    expect(stored.data.custom[0].name).toBe('Guild discount')
  })

  it('un modificador propio inválido se ignora y avisa; se puede quitar', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    await wrapper.get('[data-testid="add-custom"]').trigger('click')
    await wrapper.get('[data-testid="custom-buy"]').setValue('abc')
    expect(wrapper.get('[data-testid="custom-error"]').text()).not.toBe('')
    expect(wrapper.get('[data-testid="custom-buy"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('[data-testid="buy"]').text()).toContain('100')
    await wrapper.get('[data-testid="custom-remove"]').trigger('click')
    expect(wrapper.findAll('[data-testid="custom-item"]')).toHaveLength(0)
  })

  it('no deja pasar de 30 modificadores propios, el máximo que acepta el estado guardado', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    for (let i = 0; i < 35; i++) await wrapper.get('[data-testid="add-custom"]').trigger('click')
    expect(wrapper.findAll('[data-testid="custom-item"]')).toHaveLength(30)
    expect(wrapper.get('[data-testid="add-custom"]').attributes('disabled')).toBeDefined()
    // El estado guardado se puede volver a cargar sin perder los modificadores
    const again = await mountSuspended(PricesCalculator)
    expect(again.findAll('[data-testid="custom-item"]')).toHaveLength(30)
  })

  it('la ruta de migas dice "Players & GMs", como la insignia de la herramienta', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    expect(wrapper.get('nav').text()).toContain('Players & GMs')
  })
})
