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
