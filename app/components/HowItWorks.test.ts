import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import HowItWorks from './HowItWorks.vue'

const mount = (toolId = 'encounterDifficulty') =>
  mountSuspended(HowItWorks, { props: { toolId }, slots: { default: '<ol><li>First step</li></ol>' } })

const isOpen = (wrapper: VueWrapper) => (wrapper.element as HTMLDetailsElement).open

async function setOpen(wrapper: VueWrapper, open: boolean) {
  ;(wrapper.element as HTMLDetailsElement).open = open
  await wrapper.trigger('toggle')
  await flushPromises()
}

describe('HowItWorks', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('is collapsed on a first visit and shows the summary and content', async () => {
    const wrapper = await mount()
    expect(isOpen(wrapper)).toBe(false)
    expect(wrapper.get('summary').text()).toContain('How it works')
    expect(wrapper.text()).toContain('First step')
  })

  it('stays expanded across remounts, per tool', async () => {
    const first = await mount()
    await setOpen(first, true)
    expect(localStorage.getItem('how-it-works:encounterDifficulty')).toBe('open')
    first.unmount()
    expect(isOpen(await mount())).toBe(true)
    expect(isOpen(await mount('diceRoller'))).toBe(false)
  })

  it('works when localStorage throws', async () => {
    const fail = () => {
      throw new Error('blocked')
    }
    vi.spyOn(localStorage, 'getItem').mockImplementation(fail)
    vi.spyOn(localStorage, 'setItem').mockImplementation(fail)
    const wrapper = await mount()
    expect(isOpen(wrapper)).toBe(false)
    await setOpen(wrapper, true)
    expect(isOpen(wrapper)).toBe(true)
  })
})
