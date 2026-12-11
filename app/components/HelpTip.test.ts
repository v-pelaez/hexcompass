import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import HelpTip from './HelpTip.vue'

let wrapper: VueWrapper

async function mount(props: Record<string, unknown> = {}) {
  wrapper = await mountSuspended(HelpTip, { props: { label: 'Multiplier', text: 'More foes, harder fight.', ...props }, attachTo: document.body })
  return {
    button: wrapper.get('button'),
    popover: wrapper.get('[role="tooltip"]'),
    isOpen: () => wrapper.get('button').attributes('aria-expanded') === 'true',
  }
}

// trigger() cannot set pointerType, which is read-only on the event
async function pointer(type: string, pointerType: string, target: Element = wrapper.element) {
  target.dispatchEvent(new PointerEvent(type, { pointerType, bubbles: type === 'pointerdown' }))
  await flushPromises()
}

describe('HelpTip', () => {
  afterEach(() => {
    wrapper.unmount()
    vi.restoreAllMocks()
  })

  it('has an accessible trigger linked to a hidden tooltip', async () => {
    const { button, popover, isOpen } = await mount()
    expect(button.attributes('aria-label')).toBe('Help: Multiplier')
    expect(button.attributes('aria-controls')).toBe(popover.attributes('id'))
    expect(popover.text()).toBe('More foes, harder fight.')
    expect(isOpen()).toBe(false)
    expect(popover.isVisible()).toBe(false)
    expect(button.find('svg').attributes('aria-hidden')).toBe('true')
  })

  it('accepts the text as slot content', async () => {
    wrapper = await mountSuspended(HelpTip, { props: { label: 'X' }, slots: { default: 'From the slot' } })
    expect(wrapper.get('[role="tooltip"]').text()).toBe('From the slot')
  })

  it('opens on focus and closes when focus leaves', async () => {
    const { button, popover, isOpen } = await mount()
    button.element.focus()
    await flushPromises()
    expect(isOpen()).toBe(true)
    expect(popover.isVisible()).toBe(true)
    // Focus moving into the popover stays inside the widget
    ;(popover.element as HTMLElement).focus()
    await flushPromises()
    expect(isOpen()).toBe(true)
    ;(popover.element as HTMLElement).blur()
    await flushPromises()
    expect(isOpen()).toBe(false)
  })

  it('opens on mouse hover and closes on leave, ignoring touch hover', async () => {
    const { isOpen } = await mount()
    await pointer('pointerenter', 'touch')
    expect(isOpen()).toBe(false)
    await pointer('pointerenter', 'mouse')
    expect(isOpen()).toBe(true)
    await pointer('pointerleave', 'mouse')
    expect(isOpen()).toBe(false)
  })

  it('stays open on a tap that focuses and clicks, and closes on the next tap', async () => {
    const { button, isOpen } = await mount()
    button.element.focus()
    await button.trigger('click')
    expect(isOpen()).toBe(true)
    await pointer('pointerleave', 'mouse')
    expect(isOpen()).toBe(true)
    await button.trigger('click')
    expect(isOpen()).toBe(false)
  })

  it('closes on Escape and keeps focus on the trigger', async () => {
    const { button, popover, isOpen } = await mount()
    button.element.focus()
    ;(popover.element as HTMLElement).focus()
    await flushPromises()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(isOpen()).toBe(false)
    expect(document.activeElement).toBe(button.element)
  })

  it('closes on a pointer press outside, not inside', async () => {
    const { button, popover, isOpen } = await mount()
    await button.trigger('click')
    await pointer('pointerdown', 'touch', popover.element)
    expect(isOpen()).toBe(true)
    await pointer('pointerdown', 'touch', document.body)
    expect(isOpen()).toBe(false)
  })

  it.each([
    ['right', { left: 200, right: 450 }, -98],
    ['left', { left: -40, right: 210 }, 48],
  ])('moves back inside a 360 px viewport when it overflows on the %s', async (_side, rect, shift) => {
    const { button, popover } = await mount()
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(360)
    vi.spyOn(popover.element, 'getBoundingClientRect').mockReturnValue(rect as DOMRect)
    await button.trigger('click')
    await flushPromises()
    expect(popover.attributes('style')).toContain(`translateX(${shift}px)`)
  })
})
