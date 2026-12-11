import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

  const WIDTH = 100
  const stored = () => JSON.parse(window.localStorage.getItem(PINNED_TOOLS_KEY)!).data.pinned as string[]

  // The test DOM has no layout: cards are placed by their current order, and as in a CSS grid
  // every card of a row is as tall as the tallest one
  function layout(columns: number, heights: Record<string, number>) {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const ids = [...this.parentElement!.querySelectorAll('[data-pinned-id]')].map(el => el.getAttribute('data-pinned-id')!)
      const index = ids.indexOf(this.getAttribute('data-pinned-id')!)
      const rowHeight = (row: number) => Math.max(...ids.slice(row * columns, (row + 1) * columns).map(id => heights[id]!))
      const row = Math.floor(index / columns)
      let top = 0
      for (let previous = 0; previous < row; previous++) top += rowHeight(previous)
      return new DOMRect((index % columns) * WIDTH, top, WIDTH, rowHeight(row))
    })
  }

  async function pointer(type: string, x: number, y: number) {
    window.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y }))
    await nextTick()
  }

  describe('pointer drag', () => {
    afterEach(() => vi.restoreAllMocks())

    async function drag(id: string, x: number, y: number) {
      const mounted = await mount()
      await mounted.handle(id).trigger('pointerdown', { button: 0, clientX: x, clientY: y })
      return mounted
    }

    it('does not swap back and forth when a short card is dragged onto a taller one', async () => {
      pin('diceRoller', 'prices', 'pointBuy')
      layout(1, { diceRoller: 40, prices: 100, pointBuy: 40 })
      const { order } = await drag('diceRoller', 50, 20)

      // Over the taller card but before its middle
      await pointer('pointermove', 50, 80)
      expect(order()).toEqual(['diceRoller', 'prices', 'pointBuy'])
      // Past the middle: they swap, and the pointer is still inside the taller card
      for (const y of [91, 92, 93, 92]) {
        await pointer('pointermove', 50, y)
        expect(order()).toEqual(['prices', 'diceRoller', 'pointBuy'])
      }
      // Going back past its middle restores the order
      await pointer('pointermove', 50, 45)
      expect(order()).toEqual(['diceRoller', 'prices', 'pointBuy'])
    })

    it.each([2, 3])('keeps the order stable in a grid of %i columns', async (columns) => {
      pin('diceRoller', 'prices', 'pointBuy', 'travelSupplies')
      layout(columns, { diceRoller: 40, prices: 40, pointBuy: 100, travelSupplies: 100 })
      const { order } = await drag('diceRoller', 50, 20)

      // Sideways, to the next card of the row
      await pointer('pointermove', 140, 20)
      expect(order()).toEqual(['diceRoller', 'prices', 'pointBuy', 'travelSupplies'])
      await pointer('pointermove', 160, 20)
      await pointer('pointermove', 161, 20)
      expect(order()).toEqual(['prices', 'diceRoller', 'pointBuy', 'travelSupplies'])

      // Down into the taller second row, to the card below the starting column
      const below = [...order()]
      const target = below[columns]!
      const top = columns === 2 ? 40 : 100
      await pointer('pointermove', 50, top + 60)
      const moved = order()
      expect(moved.indexOf('diceRoller')).toBe(below.indexOf(target))
      await pointer('pointermove', 50, top + 61)
      await pointer('pointermove', 50, top + 60)
      expect(order()).toEqual(moved)
    })

    it('saves the new order only on release', async () => {
      pin('diceRoller', 'prices')
      layout(1, { diceRoller: 40, prices: 100 })
      const { wrapper, order } = await drag('diceRoller', 50, 20)

      await pointer('pointermove', 50, 100)
      expect(order()).toEqual(['prices', 'diceRoller'])
      expect(stored()).toEqual(['diceRoller', 'prices'])

      await pointer('pointerup', 50, 100)
      expect(stored()).toEqual(['prices', 'diceRoller'])
      expect(wrapper.get('[data-testid="announcer"]').text()).toBe('Dice roller moved to position 2 of 2')
    })

    it('reverts the order when the pointer is cancelled', async () => {
      pin('diceRoller', 'prices')
      layout(1, { diceRoller: 40, prices: 100 })
      const { order } = await drag('diceRoller', 50, 20)

      await pointer('pointermove', 50, 100)
      await pointer('pointercancel', 50, 100)
      expect(order()).toEqual(['diceRoller', 'prices'])
      expect(stored()).toEqual(['diceRoller', 'prices'])
    })

    it('stops listening to the pointer when unmounted', async () => {
      pin('diceRoller', 'prices')
      layout(1, { diceRoller: 40, prices: 100 })
      const removed = vi.spyOn(window, 'removeEventListener')
      const { wrapper } = await drag('diceRoller', 50, 20)

      wrapper.unmount()
      for (const type of ['pointermove', 'pointerup', 'pointercancel'])
        expect(removed).toHaveBeenCalledWith(type, expect.any(Function))
    })
  })

  it('removes an unpinned item', async () => {
    pin('diceRoller', 'prices')
    const { wrapper, order } = await mount()
    await wrapper.get('[data-pinned-id="diceRoller"] [data-testid="unpin"]').trigger('click')
    expect(order()).toEqual(['prices'])
  })
})
