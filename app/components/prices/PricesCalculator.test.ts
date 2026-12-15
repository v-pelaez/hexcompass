import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import PricesCalculator from './PricesCalculator.vue'
import { parseNumber } from './priceState'

describe('parseNumber', () => {
  it('accepts decimals and rejects garbage', () => {
    expect(parseNumber('2.5')).toBe(2.5)
    expect(parseNumber('2,5')).toBe(2.5)
    expect(parseNumber('abc')).toBeUndefined()
    expect(parseNumber('-3')).toBeUndefined()
    expect(parseNumber('')).toBeUndefined()
  })
})

async function choose(wrapper: { get: (selector: string) => { findAll: (selector: string) => { text: () => string, trigger: (event: string) => Promise<void> }[] } }, groupId: string, label: string) {
  const buttons = wrapper.get(`[data-testid="choice-${groupId}"]`).findAll('button[role="radio"]')
  await buttons.find(b => b.text() === label)!.trigger('click')
}

describe('PricesCalculator', () => {
  beforeEach(() => window.localStorage.clear())

  it('updates buy, sell and breakdown live', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    expect(wrapper.get('[data-testid="buy"]').text()).toContain('100')
    expect(wrapper.get('[data-testid="sell"]').text()).toContain('50')
    await wrapper.get('[data-testid="base"]').setValue('200')
    expect(wrapper.get('[data-testid="buy"]').text()).toContain('200')
    await choose(wrapper, 'settlement-size', 'Hamlet')
    expect(wrapper.get('[data-testid="buy"]').text()).toContain('240')
    expect(wrapper.get('[data-testid="breakdown"]').text()).toContain('1.2')
    await wrapper.get('[data-testid="sell-ratio"]').setValue('0.25')
    expect(wrapper.get('[data-testid="sell"]').text()).toContain('40')
    await wrapper.get('[data-testid="rounding-step"]').setValue('10')
    expect(wrapper.get('[data-testid="buy"]').text()).toContain('240')
  })

  it('guides the inputs in three numbered sections after a How it works card', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    expect(wrapper.get('[data-testid="how-it-works"]').text()).toContain('How it works')
    const sections = wrapper.findAll('.tool-section')
    expect(sections.map(section => section.get('[data-testid="step"]').text())).toEqual(['1', '2', '3'])
    expect(sections.map(section => section.get('h2').text())).toEqual(['Base item & currency', 'Regional & condition modifiers', 'Custom modifiers'])
    expect(sections[0]!.find('[data-testid="base"]').exists()).toBe(true)
    expect(sections[1]!.find('[data-testid="choice-settlement-size"]').exists()).toBe(true)
    expect(sections[2]!.find('[data-testid="add-custom"]').exists()).toBe(true)
  })

  it('has help tips on sell ratio, rounding step and how multipliers stack', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    expect(wrapper.get('[data-testid="ratio-help"]').text()).toContain('0.5 = 50%')
    expect(wrapper.get('[data-testid="step-help"]').text()).toContain('nearest multiple')
    expect(wrapper.get('[data-testid="stacking-help"]').text()).toContain('×1.8')
  })

  it('shows an inline error for an invalid base price', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    await wrapper.get('[data-testid="base"]').setValue('abc')
    expect(wrapper.get('[data-testid="base-error"]').text()).not.toBe('')
    expect(wrapper.get('[data-testid="base"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('[data-testid="buy"]').exists()).toBe(false)
  })

  it('persists the state', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    await wrapper.get('[data-testid="base"]').setValue('42')
    await wrapper.get('[data-testid="currency"]').setValue('sp')
    const stored = JSON.parse(window.localStorage.getItem('tool-state:prices')!)
    expect(stored.data.base).toBe('42')
    expect(stored.data.currency).toBe('sp')
  })
})

describe('PricesCalculator: explanations and custom modifiers', () => {
  beforeEach(() => window.localStorage.clear())

  it('explains each group and shows its options without multipliers', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    for (const id of ['settlement-size', 'scarcity', 'demand', 'at-war', 'trade-route-closed', 'local-reputation']) {
      expect(wrapper.get(`[data-testid="help-${id}"]`).text().length).toBeGreaterThan(20)
    }
    const group = wrapper.get('[data-testid="choice-settlement-size"]')
    expect(group.findAll('button[role="radio"]').map(b => b.text())).toEqual(['Hamlet', 'Village', 'Town', 'City', 'Metropolis'])
    expect(group.text()).not.toContain('×')
    expect(wrapper.text()).not.toContain('Settlement size')
  })

  it('a valid custom modifier is applied to the price and the breakdown', async () => {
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

  it('an invalid custom modifier is ignored with a warning; it can be removed', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    await wrapper.get('[data-testid="add-custom"]').trigger('click')
    await wrapper.get('[data-testid="custom-buy"]').setValue('abc')
    expect(wrapper.get('[data-testid="custom-error"]').text()).not.toBe('')
    expect(wrapper.get('[data-testid="custom-buy"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('[data-testid="buy"]').text()).toContain('100')
    await wrapper.get('[data-testid="custom-remove"]').trigger('click')
    expect(wrapper.findAll('[data-testid="custom-item"]')).toHaveLength(0)
  })

  it('does not allow more than 30 custom modifiers, the maximum the saved state accepts', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    for (let i = 0; i < 35; i++) await wrapper.get('[data-testid="add-custom"]').trigger('click')
    expect(wrapper.findAll('[data-testid="custom-item"]')).toHaveLength(30)
    expect(wrapper.get('[data-testid="add-custom"]').attributes('disabled')).toBeDefined()
    // The saved state can be loaded again without losing the modifiers
    const again = await mountSuspended(PricesCalculator)
    expect(again.findAll('[data-testid="custom-item"]')).toHaveLength(30)
  })

  it('the breadcrumb says "Players and Game Masters", like the tool badge', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    expect(wrapper.get('nav').text()).toContain('Players and Game Masters')
  })
})

describe('PricesCalculator: group icons', () => {
  beforeEach(() => window.localStorage.clear())

  it('shows the icon from the data file for each group', async () => {
    const wrapper = await mountSuspended(PricesCalculator)
    const legend = (id: string) => wrapper.get(`[data-testid="choice-${id}"]`).element.closest('fieldset')!.querySelector('legend svg')!
    const castle = legend('settlement-size').innerHTML
    expect(castle).not.toBe(legend('scarcity').innerHTML)
    expect(castle).not.toBe(legend('demand').innerHTML)
  })
})

describe('PricesCalculator guide hints', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['guide-enabled', 'guide-ready'])
  })

  const hints = async (enabled: boolean) => {
    window.localStorage.setItem('guide', JSON.stringify({ version: 1, data: { enabled } }))
    const wrapper = await mountSuspended(PricesCalculator)
    await nextTick()
    return wrapper
  }

  it('shows a hint under each main section when the guide is on', async () => {
    const wrapper = await hints(true)
    expect(wrapper.findAll('[data-testid="guide-hint"]')).toHaveLength(3)
  })

  it('shows no hints when the guide is off', async () => {
    const wrapper = await hints(false)
    expect(wrapper.find('[data-testid="guide-hint"]').exists()).toBe(false)
  })
})
