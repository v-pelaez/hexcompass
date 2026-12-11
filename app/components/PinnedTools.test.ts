import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { enableAutoUnmount } from '@vue/test-utils'
import PinnedTools from './PinnedTools.vue'
import { PINNED_TOOLS_KEY } from '~/utils/storageKeys'

const pin = (...ids: string[]) =>
  window.localStorage.setItem(PINNED_TOOLS_KEY, JSON.stringify({ version: 1, data: { pinned: ids } }))

// Unmounted wrappers let the next test read the storage again
enableAutoUnmount(afterEach)

describe('PinnedTools', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['pinned-tools', 'pinned-tools-stored'])
  })

  async function mount() {
    const wrapper = await mountSuspended(PinnedTools)
    await nextTick()
    const order = () => wrapper.findAll('[data-pinned-id]').map(item => item.attributes('data-pinned-id'))
    const handle = (id: string) => wrapper.get(`[data-pinned-id="${id}"] [data-testid="handle"]`)
    return { wrapper, order, handle }
  }

  it('is hidden with no pins', async () => {
    const { wrapper } = await mount()
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('reorders with the arrow keys and announces the new position', async () => {
    pin('diceRoller', 'prices', 'pointBuy')
    const { wrapper, order, handle } = await mount()
    const announcer = () => wrapper.get('[data-testid="announcer"]').text()

    await handle('diceRoller').trigger('keydown', { key: 'ArrowDown' })
    expect(order()).toEqual(['prices', 'diceRoller', 'pointBuy'])
    expect(announcer()).toBe('Dice roller moved to position 2 of 3')

    await handle('diceRoller').trigger('keydown', { key: 'ArrowRight' })
    await handle('diceRoller').trigger('keydown', { key: 'ArrowUp' })
    await handle('diceRoller').trigger('keydown', { key: 'ArrowLeft' })
    expect(order()).toEqual(['diceRoller', 'prices', 'pointBuy'])
    expect(announcer()).toBe('Dice roller moved to position 1 of 3')
  })

  it('removes an unpinned item', async () => {
    pin('diceRoller', 'prices')
    const { wrapper, order } = await mount()
    await wrapper.get('[data-pinned-id="diceRoller"] [data-testid="unpin"]').trigger('click')
    expect(order()).toEqual(['prices'])
  })
})
