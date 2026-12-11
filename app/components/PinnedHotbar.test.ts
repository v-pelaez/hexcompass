import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { enableAutoUnmount } from '@vue/test-utils'
import PinnedHotbar from './PinnedHotbar.vue'
import { PINNED_TOOLS_KEY } from '~/utils/storageKeys'

const pin = (...ids: string[]) =>
  window.localStorage.setItem(PINNED_TOOLS_KEY, JSON.stringify({ version: 1, data: { pinned: ids } }))

// Unmounted wrappers let the next test read the storage again
enableAutoUnmount(afterEach)

describe('PinnedHotbar', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['pinned-tools', 'pinned-tools-stored'])
  })

  async function mount(route: string) {
    const wrapper = await mountSuspended(PinnedHotbar, { route })
    await nextTick()
    return wrapper
  }

  it('is hidden with no pins on a page that is not a tool', async () => {
    const wrapper = await mount('/about')
    expect(wrapper.find('[data-testid="hotbar"]').exists()).toBe(false)
  })

  it('lists the pinned tools without a toggle on a page that is not a tool', async () => {
    pin('diceRoller', 'pointBuy')
    const wrapper = await mount('/about')
    expect(wrapper.get('nav').attributes('aria-label')).toBe('Pinned tools')
    expect(wrapper.findAll('a').map(link => link.attributes('href'))).toEqual([expect.stringMatching(/\/dice-roller$/), expect.stringMatching(/\/5e-2024\/point-buy-calculator$/)])
    expect(wrapper.find('[aria-current]').exists()).toBe(false)
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('marks the active tool, also under another system', async () => {
    pin('diceRoller', 'pointBuy')
    const wrapper = await mount('/agnostic/point-buy-calculator')
    const current = wrapper.findAll('[aria-current="page"]')
    expect(current.map(link => link.attributes('data-hotbar-id'))).toEqual(['pointBuy'])
  })

  it('pins and unpins the current tool', async () => {
    const wrapper = await mount('/dice-roller')
    const button = wrapper.get('button')
    expect(wrapper.find('nav').exists()).toBe(false)
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(button.text()).toContain('Pin this tool')

    await button.trigger('click')
    expect(button.attributes('aria-pressed')).toBe('true')
    expect(button.text()).toBe('Pinned')
    expect(wrapper.get('[data-hotbar-id="diceRoller"]').attributes('aria-current')).toBe('page')

    await button.trigger('click')
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(wrapper.find('[data-hotbar-id]').exists()).toBe(false)
  })
})
