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
    clearNuxtState(['pinned-tools', 'pinned-tools-stored', 'guide-enabled', 'guide-ready'])
  })

  async function mount(route: string) {
    // Attached to the document so that focus can be checked
    const wrapper = await mountSuspended(PinnedHotbar, { route, attachTo: document.body })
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
    expect(wrapper.find('[data-testid="pin-current"]').exists()).toBe(false)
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

  describe('edit mode', () => {
    const order = (wrapper: Awaited<ReturnType<typeof mount>>) =>
      wrapper.findAll('[data-edit-index]').map(item => item.find('[data-move="1"]').attributes('aria-label'))
    const stored = () => JSON.parse(window.localStorage.getItem(PINNED_TOOLS_KEY) ?? '{}').data.pinned

    it('has no Edit button without pins', async () => {
      const wrapper = await mount('/dice-roller')
      expect(wrapper.find('[data-testid="edit-pins"]').exists()).toBe(false)
    })

    it('shows move and unpin controls with the ends disabled, and hides the pin toggle', async () => {
      pin('diceRoller', 'pointBuy', 'prices')
      const wrapper = await mount('/dice-roller')
      const edit = wrapper.get('[data-testid="edit-pins"]')
      expect(edit.attributes('aria-label')).toBe('Edit pinned tools')
      await edit.trigger('click')
      expect(edit.attributes('aria-label')).toBe('Done')
      expect(wrapper.find('[data-testid="pin-current"]').exists()).toBe(false)
      const lefts = wrapper.findAll('[data-move="-1"]')
      const rights = wrapper.findAll('[data-move="1"]')
      expect(lefts.map(b => b.attributes('disabled') !== undefined)).toEqual([true, false, false])
      expect(rights.map(b => b.attributes('disabled') !== undefined)).toEqual([false, false, true])
      expect(lefts[1]!.attributes('aria-label')).toMatch(/^Move .+ left$/)
      expect(wrapper.findAll('[data-unpin]')[0]!.attributes('aria-label')).toMatch(/^Unpin /)
    })

    it('moves and unpins, persisting the order', async () => {
      pin('diceRoller', 'pointBuy', 'prices')
      const wrapper = await mount('/about')
      await wrapper.get('[data-testid="edit-pins"]').trigger('click')
      await wrapper.findAll('[data-move="1"]')[0]!.trigger('click')
      expect(stored()).toEqual(['pointBuy', 'diceRoller', 'prices'])
      await wrapper.findAll('[data-move="-1"]')[2]!.trigger('click')
      expect(stored()).toEqual(['pointBuy', 'prices', 'diceRoller'])
      await wrapper.findAll('[data-unpin]')[0]!.trigger('click')
      expect(stored()).toEqual(['prices', 'diceRoller'])
      expect(order(wrapper)).toHaveLength(2)
    })

    it('reorders by drag and drop', async () => {
      pin('diceRoller', 'pointBuy', 'prices')
      const wrapper = await mount('/about')
      await wrapper.get('[data-testid="edit-pins"]').trigger('click')
      const items = wrapper.findAll('[data-edit-index]')
      await items[0]!.trigger('dragstart')
      await items[2]!.trigger('drop')
      expect(stored()).toEqual(['pointBuy', 'prices', 'diceRoller'])
    })

    it('focuses the pin toggle after unpinning the last tool', async () => {
      pin('diceRoller')
      const wrapper = await mount('/dice-roller')
      await wrapper.get('[data-testid="edit-pins"]').trigger('click')
      await wrapper.get('[data-unpin]').trigger('click')
      await nextTick()
      expect(wrapper.find('[data-testid="edit-pins"]').exists()).toBe(false)
      expect(document.activeElement).toBe(wrapper.get('[data-testid="pin-current"]').element)
    })

    it('leaves edit mode with Done or Escape and focuses the Edit button', async () => {
      pin('diceRoller', 'pointBuy')
      const wrapper = await mount('/about')
      const edit = wrapper.get('[data-testid="edit-pins"]')
      for (const leave of [() => edit.trigger('click'), () => wrapper.get('[data-testid="hotbar"]').trigger('keydown', { key: 'Escape' })]) {
        await edit.trigger('click')
        expect(wrapper.find('[data-move]').exists()).toBe(true)
        await leave()
        await nextTick()
        expect(wrapper.find('[data-move]').exists()).toBe(false)
        expect(edit.attributes('aria-label')).toBe('Edit pinned tools')
        expect(document.activeElement).toBe(edit.element)
      }
    })
  })

  it('has a guide switch with switch semantics that turns the guide off and on', async () => {
    const wrapper = await mount('/dice-roller')
    const guide = wrapper.get('[data-testid="guide-switch"]')
    expect(guide.attributes('role')).toBe('switch')
    expect(guide.attributes('aria-label')).toBe('Guide')
    expect(guide.attributes('aria-checked')).toBe('true')
    await guide.trigger('click')
    expect(guide.attributes('aria-checked')).toBe('false')
    expect(JSON.parse(window.localStorage.getItem('guide')!).data.enabled).toBe(false)
    await guide.trigger('click')
    expect(guide.attributes('aria-checked')).toBe('true')
  })

  it('shows the guide switch as off for a visitor who turned it off, also with pins', async () => {
    window.localStorage.setItem('guide', JSON.stringify({ version: 1, data: { enabled: false } }))
    pin('diceRoller')
    const wrapper = await mount('/dice-roller')
    expect(wrapper.get('[data-testid="guide-switch"]').attributes('aria-checked')).toBe('false')
  })
})
