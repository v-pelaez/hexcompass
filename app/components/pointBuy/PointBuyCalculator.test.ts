import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { useRouter } from '#imports'
import PointBuyCalculator from './PointBuyCalculator.vue'

const KEY = 'tool-state:pointBuy:agnostic'
const stored = (key: string) => JSON.parse(window.localStorage.getItem(key)!)

describe('PointBuyCalculator', () => {
  beforeEach(() => window.localStorage.clear())

  it('the steppers go up and down and the budget updates', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: '5e-2024' } })
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('27')
    expect(wrapper.get('[data-testid="dec-str"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-testid="inc-str"]').trigger('click')
    expect(wrapper.get('[data-testid="score-str"]').text()).toBe('9')
    expect(wrapper.get('[data-testid="spent"]').text()).toBe('1')
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('26')
    expect(wrapper.get('[data-testid="mod-str"]').text()).toBe('-1')
    await wrapper.get('[data-testid="dec-str"]').trigger('click')
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('27')
  })

  it('disables + at the maximum and when the budget is not enough', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: '5e-2024' } })
    for (let i = 0; i < 7; i++) await wrapper.get('[data-testid="inc-str"]').trigger('click')
    expect(wrapper.get('[data-testid="score-str"]').text()).toBe('15')
    expect(wrapper.get('[data-testid="inc-str"]').attributes('disabled')).toBeDefined()
    for (let i = 0; i < 7; i++) await wrapper.get('[data-testid="inc-dex"]').trigger('click')
    for (let i = 0; i < 6; i++) await wrapper.get('[data-testid="inc-con"]').trigger('click')
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('2')
    for (let i = 0; i < 2; i++) await wrapper.get('[data-testid="inc-int"]').trigger('click')
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('0')
    expect(wrapper.get('[data-testid="inc-wis"]').attributes('disabled')).toBeDefined()
  })

  it('persists the scores per system', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: '5e-2014' } })
    await wrapper.get('[data-testid="inc-wis"]').trigger('click')
    expect(stored('tool-state:pointBuy:5e-2014').data.scores.wis).toBe(9)
    expect(window.localStorage.getItem('tool-state:pointBuy:5e-2024')).toBeNull()
  })

  it('explains the tool and shows the scores section only for a preset', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: '5e-2024' } })
    expect(wrapper.find('[data-testid="how-it-works"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="scores-section"] h2').text()).toBe('Ability scores')
    expect(wrapper.find('[data-testid="rules-section"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="cost-help"] [role="tooltip"]').text()).toContain('Total points')
  })

  it('splits custom mode into rules and scores sections with help', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    expect(wrapper.get('[data-testid="rules-section"] h2').text()).toBe('Custom rules')
    expect(wrapper.get('[data-testid="scores-section"] h2').text()).toBe('Ability scores')
    expect(wrapper.get('[data-testid="modifier-help"] [role="tooltip"]').text()).toContain('rounds down')
  })

  it('invalid custom rules show errors and disable the calculator', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    expect(wrapper.find('[data-testid="error-budget"]').exists()).toBe(false)
    await wrapper.get('[data-testid="rules-budget"]').setValue('abc')
    expect(wrapper.get('[data-testid="error-budget"]').text()).not.toBe('')
    expect(wrapper.get('[data-testid="rules-budget"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('[data-testid="invalid-result"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="inc-str"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="dec-str"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-testid="rules-budget"]').setValue('10')
    expect(wrapper.find('[data-testid="invalid-result"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('10')
  })

  it('editing limits and the cost table updates the calculator', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    await wrapper.get('[data-testid="rules-maxScore"]').setValue('16')
    expect(wrapper.get('[data-testid="error-costTable"]').text()).not.toBe('')
    expect(wrapper.get('[data-testid="inc-str"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-testid="cost-input-16"]').setValue('12')
    expect(wrapper.find('[data-testid="error-costTable"]').exists()).toBe(false)
    await wrapper.get('[data-testid="cost-input-9"]').setValue('3')
    await wrapper.get('[data-testid="inc-str"]').trigger('click')
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('24')
    // Invalid range
    await wrapper.get('[data-testid="rules-minScore"]').setValue('20')
    expect(wrapper.get('[data-testid="error-maxScore"]').text()).not.toBe('')
  })

  it('a table modifier requires covering the range', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    await wrapper.get('[data-testid="modifier-model"]').setValue('table')
    expect(wrapper.get('[data-testid="error-modifier"]').text()).not.toBe('')
    for (let score = 8; score <= 15; score++) await wrapper.get(`[data-testid="mod-input-${score}"]`).setValue(String(score - 8))
    expect(wrapper.find('[data-testid="error-modifier"]').exists()).toBe(false)
    await wrapper.get('[data-testid="inc-str"]').trigger('click')
    expect(wrapper.get('[data-testid="mod-str"]').text()).toBe('+1')
  })

  it('adding, renaming and removing attributes', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    await wrapper.get('[data-testid="inc-str"]').trigger('click')
    await wrapper.get('[data-testid="key-0"]').setValue('might')
    expect(wrapper.get('[data-testid="score-might"]').text()).toBe('9')
    await wrapper.get('[data-testid="add-key"]').trigger('click')
    expect(wrapper.findAll('[data-testid^="row-"]')).toHaveLength(7)
    await wrapper.get('[data-testid="key-1"]').setValue('might')
    expect(wrapper.get('[data-testid="error-attributeKeys"]').text()).not.toBe('')
    await wrapper.get('[data-testid="remove-key-1"]').trigger('click')
    expect(wrapper.find('[data-testid="error-attributeKeys"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-testid^="row-"]')).toHaveLength(6)
  })

  it('custom rules survive reloading and export/import', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    await wrapper.get('[data-testid="rules-budget"]').setValue('30')
    await wrapper.get('[data-testid="inc-str"]').trigger('click')
    const saved = window.localStorage.getItem(KEY)!
    expect(stored(KEY).data.rules.budget).toBe('30')

    const reloaded = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    expect((reloaded.get('[data-testid="rules-budget"]').element as HTMLInputElement).value).toBe('30')
    expect(reloaded.get('[data-testid="score-str"]').text()).toBe('9')

    window.localStorage.clear()
    const fresh = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    expect((fresh.get('[data-testid="rules-budget"]').element as HTMLInputElement).value).toBe('27')
    const input = fresh.get('[data-testid="import-input"]').element as HTMLInputElement
    const file = new File([saved], 'pointBuy-agnostic.json', { type: 'application/json' })
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    await fresh.get('[data-testid="import-input"]').trigger('change')
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect((fresh.get('[data-testid="rules-budget"]').element as HTMLInputElement).value).toBe('30')
    expect(fresh.get('[data-testid="score-str"]').text()).toBe('9')
  })

  it('customizing copies the profile rules to custom mode', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: '5e-2014' } })
    await wrapper.get('[data-testid="inc-str"]').trigger('click')
    await wrapper.get('[data-testid="customize"]').trigger('click')
    const copy = stored(KEY).data
    expect(copy.rules.budget).toBe('27')
    expect(copy.rules.costTable['15']).toBe('9')
    expect(copy.scores.str).toBe(9)
    // Waits for navigation to finish: if it ends after the environment is torn down, vue-router throws an unhandled rejection (fails on slow CI)
    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toContain('/agnostic/'))
  })
})

describe('PointBuyCalculator guide hints', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['guide-enabled', 'guide-ready'])
  })

  const hints = async (enabled: boolean) => {
    window.localStorage.setItem('guide', JSON.stringify({ version: 1, data: { enabled } }))
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: '5e-2024' } })
    await nextTick()
    return wrapper
  }

  it('shows a hint under each main section when the guide is on', async () => {
    const wrapper = await hints(true)
    expect(wrapper.findAll('[data-testid="guide-hint"]')).toHaveLength(1)
    expect(wrapper.find('[data-testid="scores-section"] [data-testid="guide-hint"]').exists()).toBe(true)
  })

  it('shows no hints when the guide is off', async () => {
    const wrapper = await hints(false)
    expect(wrapper.find('[data-testid="guide-hint"]').exists()).toBe(false)
  })
})
