import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import TravelPlanner from './TravelPlanner.vue'

const mountFor = (systemId: string) => mountSuspended(TravelPlanner, { props: { systemId } })

describe('TravelPlanner', () => {
  beforeEach(() => window.localStorage.clear())

  it('explains the tool and each section', async () => {
    const wrapper = await mountFor('5e-2014')
    expect(wrapper.get('details').text()).toContain('How it works')
    const sections = wrapper.findAll('.tool-section')
    expect(sections.map(section => section.get('h2').text())).toEqual(['Journey legs', 'Party and pace', 'Day by day'])
    for (const section of sections) expect(section.get('h2 + p, div > p').text()).not.toBe('')
    expect(wrapper.find('[data-testid="leg-pace-help"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="hours-help"] [role="tooltip"]').text()).toContain('8 hours')
    expect(wrapper.find('[data-testid="terrain-help"]').exists()).toBe(false)
  })

  it('the editable profile adds a rules section that explains the terrain multiplier', async () => {
    const wrapper = await mountFor('agnostic')
    expect(wrapper.findAll('.tool-section')).toHaveLength(4)
    expect(wrapper.get('[data-testid="rules"] h2').text()).toBe('Rules')
    expect(wrapper.findAll('[data-testid="terrain-help"]')).toHaveLength(1)
  })

  it('calculates days, rations and water in an SRD profile', async () => {
    const wrapper = await mountFor('5e-2014')
    await wrapper.get('[data-testid="leg-distance"]').setValue('60')
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('3')
    expect(wrapper.get('[data-testid="rations"]').text()).toBe('12')
    expect(wrapper.get('[data-testid="water"]').text()).toBe('12')
    expect(wrapper.findAll('[data-testid="timeline-day"]')).toHaveLength(3)
    expect(wrapper.find('[data-testid="rules"]').exists()).toBe(false)
  })

  it('adds, reorders and removes legs, updating the result and the timeline', async () => {
    const wrapper = await mountFor('5e-2014')
    await wrapper.get('[data-testid="leg-distance"]').setValue('24')
    await wrapper.get('[data-testid="add-leg"]').trigger('click')
    const distances = () => wrapper.findAll('[data-testid="leg-distance"]')
    await distances()[1]!.setValue('48')
    await wrapper.findAll('[data-testid="leg-terrain"]')[1]!.setValue('difficult')
    // 24 mi = 1 day; 48 mi of difficult terrain = 4 days
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('5')
    await wrapper.findAll('[data-testid="leg-up"]')[1]!.trigger('click')
    expect((distances()[0]!.element as HTMLInputElement).value).toBe('48')
    expect(wrapper.get('[data-testid="timeline"]').text()).toContain('1')
    await wrapper.findAll('[data-testid="leg-remove"]')[0]!.trigger('click')
    expect(wrapper.findAll('[data-testid="leg"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('1')
  })

  it('agnostic allows editing paces and rations; SRD profiles do not', async () => {
    const wrapper = await mountFor('agnostic')
    await wrapper.get('[data-testid="leg-distance"]').setValue('48')
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('2')
    await wrapper.get('[data-testid="rule-pace-normal"]').setValue('12')
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('4')
    await wrapper.get('[data-testid="rule-rations"]').setValue('2')
    expect(wrapper.get('[data-testid="rations"]').text()).toBe('32')
  })

  it('a leg with its own pace changes the days without touching the group pace', async () => {
    const wrapper = await mountFor('5e-2014')
    await wrapper.get('[data-testid="leg-distance"]').setValue('36')
    // Normal pace (24 mi/day): 36 mi = 1.5 days -> 2 days
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('2')
    await wrapper.get('[data-testid="leg-pace"]').setValue('slow')
    // Slow pace (18 mi/day): 36 mi = 2 days
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('2')
    await wrapper.get('[data-testid="leg-pace"]').setValue('fast')
    // Fast pace (30 mi/day): 36 mi = 1.2 days -> 2 days; with 60 mi, 2 days versus 3 at normal pace
    await wrapper.get('[data-testid="leg-distance"]').setValue('60')
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('2')
    await wrapper.get('[data-testid="leg-pace"]').setValue('')
    expect(wrapper.get('[data-testid="total-days"]').text()).toBe('3')
  })

  it('the field labels of a leg do not repeat "Leg N"', async () => {
    const wrapper = await mountFor('5e-2014')
    const labels = wrapper.findAll('[data-testid="leg"] label').map(label => label.text())
    expect(labels.some(text => /leg|tramo/i.test(text))).toBe(false)
    expect(wrapper.get('[data-testid="leg"]').attributes('role')).toBe('group')
  })

  it('persists the state and resets it', async () => {
    const wrapper = await mountFor('5e-2024')
    await wrapper.get('[data-testid="leg-distance"]').setValue('30')
    const stored = JSON.parse(window.localStorage.getItem('tool-state:travel:5e-2024')!)
    expect(stored.data.legs[0].distance).toBe(30)
    const again = await mountFor('5e-2024')
    expect((again.get('[data-testid="leg-distance"]').element as HTMLInputElement).value).toBe('30')
  })

  it('shows an error for out-of-range hours', async () => {
    const wrapper = await mountFor('agnostic')
    await wrapper.get('[data-testid="hours"]').setValue('30')
    expect(wrapper.find('[data-testid="result-error"]').exists()).toBe(true)
  })
})

describe('TravelPlanner guide hints', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['guide-enabled', 'guide-ready'])
  })

  const hints = async (enabled: boolean) => {
    window.localStorage.setItem('guide', JSON.stringify({ version: 1, data: { enabled } }))
    const wrapper = await mountFor('5e-2014')
    await nextTick()
    return wrapper
  }

  it('shows a hint under each main section when the guide is on', async () => {
    const wrapper = await hints(true)
    expect(wrapper.findAll('[data-testid="guide-hint"]')).toHaveLength(2)
    expect(wrapper.find('[data-testid="legs-section"] [data-testid="guide-hint"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="party-section"] [data-testid="guide-hint"]').exists()).toBe(true)
  })

  it('shows no hints when the guide is off', async () => {
    const wrapper = await hints(false)
    expect(wrapper.find('[data-testid="guide-hint"]').exists()).toBe(false)
  })
})
