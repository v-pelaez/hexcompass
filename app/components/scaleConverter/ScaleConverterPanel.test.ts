import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ScaleConverterPanel from './ScaleConverterPanel.vue'
import { parseAmount } from './scaleConverterState'

describe('parseAmount', () => {
  it('accepts decimals and rejects garbage', () => {
    expect(parseAmount('2,5')).toBe(2.5)
    expect(parseAmount('abc')).toBeUndefined()
    expect(parseAmount('-1')).toBeUndefined()
  })
})

describe('ScaleConverterPanel', () => {
  beforeEach(() => window.localStorage.clear())

  it('converts live to all the other units', async () => {
    const wrapper = await mountSuspended(ScaleConverterPanel)
    await wrapper.get('[data-testid="value"]').setValue('1')
    await wrapper.get('[data-testid="unit"]').setValue('km')
    expect(wrapper.get('[data-testid="out-m"]').text()).toBe('1,000')
    expect(wrapper.get('[data-testid="out-mi"]').text()).toContain('0.6214')
    expect(wrapper.find('[data-testid="out-km"]').exists()).toBe(false)
  })

  it('shows an inline error for an invalid value', async () => {
    const wrapper = await mountSuspended(ScaleConverterPanel)
    await wrapper.get('[data-testid="value"]').setValue('abc')
    expect(wrapper.get('[data-testid="value-error"]').text()).not.toBe('')
    expect(wrapper.get('[data-testid="value"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('[data-testid="result-empty"]').exists()).toBe(true)
  })

  it('converts cells and distance with presets and a custom grid', async () => {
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

  it('separates the two converters into sections with a how-it-works card', async () => {
    const wrapper = await mountSuspended(ScaleConverterPanel)
    expect(wrapper.get('details').text()).toContain('How it works')
    const unit = wrapper.get('[data-testid="unit-section"]')
    expect(unit.get('h2').text()).toBe('Unit converter')
    expect(unit.find('[data-testid="value"]').exists()).toBe(true)
    const grid = wrapper.get('[data-testid="grid-section"]')
    expect(grid.get('h2').text()).toBe('Map grid converter')
    expect(grid.find('[data-testid="cells"]').exists()).toBe(true)
  })

  it('explains the grid presets and the two-way cell conversion', async () => {
    const wrapper = await mountSuspended(ScaleConverterPanel)
    expect(wrapper.get('[data-testid="preset-help"]').text()).toContain('overland travel')
    expect(wrapper.get('[data-testid="cells-help"]').text()).toContain('both ways')
  })

  it('persists the state', async () => {
    const wrapper = await mountSuspended(ScaleConverterPanel)
    await wrapper.get('[data-testid="value"]').setValue('42')
    await wrapper.get('[data-testid="preset"]').setValue('m15')
    const stored = JSON.parse(window.localStorage.getItem('tool-state:scaleConverter')!)
    expect(stored.data.value).toBe('42')
    expect(stored.data.gridUnit).toBe('m')
  })
})

describe('ScaleConverterPanel guide hints', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['guide-enabled', 'guide-ready'])
  })

  const hints = async (enabled: boolean) => {
    window.localStorage.setItem('guide', JSON.stringify({ version: 1, data: { enabled } }))
    const wrapper = await mountSuspended(ScaleConverterPanel)
    await nextTick()
    return wrapper
  }

  it('shows a hint under each main section when the guide is on', async () => {
    const wrapper = await hints(true)
    expect(wrapper.findAll('[data-testid="guide-hint"]')).toHaveLength(2)
    expect(wrapper.find('[data-testid="unit-section"] [data-testid="guide-hint"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="grid-section"] [data-testid="guide-hint"]').exists()).toBe(true)
  })

  it('shows no hints when the guide is off', async () => {
    const wrapper = await hints(false)
    expect(wrapper.find('[data-testid="guide-hint"]').exists()).toBe(false)
  })
})
