import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { enableAutoUnmount, flushPromises, type VueWrapper } from '@vue/test-utils'
import ToolMenuList from './ToolMenuList.vue'
import { plannedToolPath, plannedTools, type PlannedTool } from '~/utils/plannedTools'
import { PINNED_TOOLS_KEY } from '~/utils/storageKeys'

// Unmounted wrappers let the next test read the storage again
enableAutoUnmount(afterEach)

const headings = (wrapper: VueWrapper) => wrapper.findAll('h3').map(heading => heading.text())
const idsIn = (wrapper: VueWrapper, group: string) => wrapper.findAll(`[data-group="${group}"] li[data-tool]`).map(item => item.attributes('data-tool'))
const toggle = (wrapper: VueWrapper, group: string, id: string) => wrapper.get(`[data-group="${group}"] [data-tool="${id}"] [data-testid="pin-toggle"]`)

function seed(pinned: string[]) {
  window.localStorage.setItem(PINNED_TOOLS_KEY, JSON.stringify({ version: 1, data: { pinned } }))
}

describe('ToolMenuList', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['pinned-tools', 'pinned-tools-stored'])
  })

  it('lists the 9 tools with icon, link, audience badge and pin toggle', async () => {
    const wrapper = await mountSuspended(ToolMenuList)
    const items = wrapper.findAll('li[data-tool]')
    expect(items).toHaveLength(9)
    for (const item of items) {
      expect(item.find('a').exists()).toBe(true)
      expect(item.find('a button').exists()).toBe(false)
      expect(item.find('svg').exists()).toBe(true)
      expect(item.find('[data-audience]').exists()).toBe(true)
      expect(item.get('[data-testid="pin-toggle"]').classes()).toContain('size-11')
    }
  })

  it('groups by category and hides the empty ones under a filter', async () => {
    const wrapper = await mountSuspended(ToolMenuList)
    expect(headings(wrapper)).toEqual(['At the table', 'Prep & worldbuilding', 'Characters'])
    await wrapper.get('[data-filter="gms"]').trigger('click')
    expect(headings(wrapper)).toEqual(['At the table', 'Prep & worldbuilding'])
    expect(idsIn(wrapper, 'prep')).toContain('encounterDifficulty')
    await wrapper.get('[data-filter="players"]').trigger('click')
    expect(headings(wrapper)).toEqual(['At the table', 'Prep & worldbuilding', 'Characters'])
    expect(idsIn(wrapper, 'prep')).toEqual(['prices'])
    await wrapper.get('[data-filter="all"]').trigger('click')
    expect(wrapper.findAll('li[data-tool]')).toHaveLength(9)
  })

  it('shows a top Pinned section unaffected by the audience filter, while rows keep their pin toggle', async () => {
    seed(['prices', 'pointBuy'])
    const wrapper = await mountSuspended(ToolMenuList, { attachTo: document.body })
    await flushPromises()
    const pinnedSection = wrapper.get('[data-group="pinned"]')
    expect(pinnedSection.attributes('aria-labelledby')).toBe('tool-menu-pinned')
    expect(headings(wrapper)).toEqual(['Pinned', 'At the table', 'Prep & worldbuilding', 'Characters'])
    expect(idsIn(wrapper, 'pinned')).toEqual(['prices', 'pointBuy'])
    expect(pinnedSection.findAll('a').map(link => link.attributes('href'))).toEqual([
      expect.stringMatching(/\/price-list$/),
      expect.stringMatching(/\/5e-2024\/point-buy-calculator$/),
    ])

    // Filtering by GMs hides pointBuy from categories but keeps it in Pinned
    await wrapper.get('[data-filter="gms"]').trigger('click')
    expect(idsIn(wrapper, 'pinned')).toEqual(['prices', 'pointBuy'])
    await wrapper.get('[data-filter="all"]').trigger('click')

    const pinnedRow = toggle(wrapper, 'prep', 'prices')
    expect(pinnedRow.attributes('aria-pressed')).toBe('true')

    const push = vi.spyOn(useRouter(), 'push')
    const button = toggle(wrapper, 'live', 'diceRoller')
    await button.trigger('click')
    expect(button.attributes('aria-pressed')).toBe('true')
    expect(useState<string[]>('pinned-tools').value).toContain('diceRoller')
    expect(idsIn(wrapper, 'pinned')).toEqual(['prices', 'pointBuy', 'diceRoller'])
    await button.trigger('click')
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(push).not.toHaveBeenCalled()
    push.mockRestore()
  })

  it('reorders and unpins in Edit mode with keyboard-safe focus management', async () => {
    const stored = () => JSON.parse(window.localStorage.getItem(PINNED_TOOLS_KEY) ?? '{}').data.pinned
    seed(['diceRoller', 'pointBuy', 'prices'])
    const wrapper = await mountSuspended(ToolMenuList, { attachTo: document.body })
    await flushPromises()

    const edit = wrapper.get('[data-testid="edit-pins"]')
    expect(edit.attributes('aria-label')).toBe('Edit pinned tools')
    await edit.trigger('click')
    expect(edit.attributes('aria-label')).toBe('Done')

    const ups = () => wrapper.findAll('[data-move="-1"]')
    const downs = () => wrapper.findAll('[data-move="1"]')
    expect(ups().map(b => b.attributes('disabled') !== undefined)).toEqual([true, false, false])
    expect(downs().map(b => b.attributes('disabled') !== undefined)).toEqual([false, false, true])
    expect(ups()[1]!.attributes('aria-label')).toMatch(/^Move .+ up$/)
    expect(downs()[0]!.attributes('aria-label')).toMatch(/^Move .+ down$/)
    expect(wrapper.findAll('[data-unpin]')[0]!.attributes('aria-label')).toMatch(/^Unpin /)

    // Moving the second item up to index 0 disables its Up button and moves focus to its Down button
    await ups()[1]!.trigger('click')
    await nextTick()
    expect(stored()).toEqual(['pointBuy', 'diceRoller', 'prices'])
    expect(document.activeElement).toBe(downs()[0]!.element)

    // Moving the second item down to the last slot disables its Down button and moves focus to its Up button
    await downs()[1]!.trigger('click')
    await nextTick()
    expect(stored()).toEqual(['pointBuy', 'prices', 'diceRoller'])
    expect(document.activeElement).toBe(ups()[2]!.element)

    // Drag and drop reorders too
    const rows = wrapper.findAll('[data-edit-index]')
    await rows[0]!.trigger('dragstart')
    await rows[2]!.trigger('drop')
    expect(stored()).toEqual(['prices', 'diceRoller', 'pointBuy'])

    // Unpinning keeps focus on the next item's unpin button
    await wrapper.findAll('[data-unpin]')[0]!.trigger('click')
    await nextTick()
    expect(stored()).toEqual(['diceRoller', 'pointBuy'])
    expect(document.activeElement).toBe(wrapper.findAll('[data-unpin]')[0]!.element)

    // Escape leaves edit mode and restores focus to the Edit button
    await wrapper.get('[data-group="pinned"]').trigger('keydown', { key: 'Escape' })
    await nextTick()
    expect(wrapper.find('[data-move]').exists()).toBe(false)
    expect(edit.attributes('aria-label')).toBe('Edit pinned tools')
    expect(document.activeElement).toBe(edit.element)

    // Unpinning the last remaining tool removes the Pinned section and moves focus cleanly
    await edit.trigger('click')
    await wrapper.findAll('[data-unpin]')[0]!.trigger('click')
    await nextTick()
    await wrapper.get('[data-unpin]').trigger('click')
    await nextTick()
    expect(wrapper.find('[data-group="pinned"]').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('[data-filter]').element)
  })

  it('says so when the pin limit refuses a tool', async () => {
    // There are only as many tools as pins, so the list is filled with unknown ids
    useState<string[]>('pinned-tools').value = Array.from({ length: 9 }, (_, index) => `other-${index}`)
    const wrapper = await mountSuspended(ToolMenuList)
    await toggle(wrapper, 'live', 'diceRoller').trigger('click')
    expect(toggle(wrapper, 'live', 'diceRoller').attributes('aria-pressed')).toBe('false')
    expect(wrapper.get('[data-group="live"] [data-tool="diceRoller"] [data-testid="pin-limit"]').text()).toContain('up to 9')
  })

  it('builds routes per language, with a system for profile tools', () => {
    const pointBuy = plannedTools.find(item => item.id === 'pointBuy') as PlannedTool
    const dice = plannedTools.find(item => item.id === 'diceRoller') as PlannedTool
    expect(plannedToolPath(pointBuy, 'en')).toBe('/5e-2024/point-buy-calculator')
    expect(plannedToolPath(pointBuy, 'es')).toBe('/es/5e-2024/calculadora-point-buy')
    expect(plannedToolPath(dice, 'es')).toBe('/es/tirador-de-dados')
  })
})
