import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ChoiceGroup from './ChoiceGroup.vue'

const option = (value: string) => ({ value, label: value.toUpperCase() })
const three = ['a', 'b', 'c'].map(option)
const four = ['a', 'b', 'c', 'd'].map(option)
const base = { modelValue: 'a', label: 'Mode' }
const original = window.matchMedia

function viewport(wide: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({ matches: wide, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as typeof window.matchMedia
}

afterEach(() => { window.matchMedia = original })

describe('ChoiceGroup', () => {
  it('renders up to 3 options as equal-width segments in one row', async () => {
    viewport(false)
    const wrapper = await mountSuspended(ChoiceGroup, { props: { ...base, options: three } })
    const group = wrapper.get('[role="radiogroup"]')
    expect(group.attributes('aria-label')).toBe('Mode')
    expect(group.classes()).toEqual(expect.arrayContaining(['grid', 'grid-flow-col', 'auto-cols-fr']))
    expect(group.classes()).not.toContain('flex-wrap')
    expect(wrapper.find('select').exists()).toBe(false)
    expect(wrapper.findAll('[role="radio"]').map(b => b.attributes('aria-checked'))).toEqual(['true', 'false', 'false'])
  })

  it('emits the chosen value on click and with the arrow keys', async () => {
    viewport(true)
    const wrapper = await mountSuspended(ChoiceGroup, { props: { ...base, options: three } })
    const radios = wrapper.findAll('[role="radio"]')
    await radios[2]!.trigger('click')
    await radios[0]!.trigger('keydown', { key: 'ArrowRight' })
    await radios[0]!.trigger('keydown', { key: 'ArrowLeft' })
    expect(wrapper.emitted('update:modelValue')).toEqual([['c'], ['b'], ['c']])
  })

  it('switches to a dropdown for more than 3 options below 1024 px', async () => {
    viewport(false)
    const wrapper = await mountSuspended(ChoiceGroup, { props: { ...base, options: four } })
    const select = wrapper.get('select')
    expect(select.attributes('aria-label')).toBe('Mode')
    expect(select.findAll('option')).toHaveLength(4)
    await select.setValue('d')
    expect(wrapper.emitted('update:modelValue')).toEqual([['d']])
    expect(wrapper.get('[data-testid="choice-segments"]').attributes('aria-hidden')).toBe('true')
  })

  it('clamps the hidden segments to the root width so they cannot widen the page', async () => {
    viewport(false)
    const wrapper = await mountSuspended(ChoiceGroup, { props: { ...base, options: four } })
    const classes = wrapper.get('[data-testid="choice-segments"]').classes()
    expect(classes).toContain('inset-x-0')
    expect(classes).toContain('overflow-hidden')
    expect(classes).not.toContain('w-max')
  })

  it('keeps the segments for more than 3 options on a wide screen', async () => {
    viewport(true)
    const wrapper = await mountSuspended(ChoiceGroup, { props: { ...base, options: four } })
    expect(wrapper.find('select').exists()).toBe(false)
    expect(wrapper.findAll('[role="radio"]')).toHaveLength(4)
  })

  it('returns to segments when the container has room again after overflowing', async () => {
    viewport(true)
    let available = 200
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(300)
    const client = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => available)
    try {
      const wrapper = await mountSuspended(ChoiceGroup, { props: { ...base, options: three } })
      await nextTick()
      await nextTick()
      expect(wrapper.attributes('data-mode')).toBe('dropdown')
      available = 400
      window.dispatchEvent(new Event('resize'))
      await nextTick()
      await nextTick()
      expect(wrapper.attributes('data-mode')).toBe('segments')
      expect(wrapper.find('select').exists()).toBe(false)
    }
    finally {
      scroll.mockRestore()
      client.mockRestore()
    }
  })
})
