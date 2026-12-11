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

  it('shows the pinned tools first and in their order, whatever the filter', async () => {
    seed(['prices', 'pointBuy'])
    const wrapper = await mountSuspended(ToolMenuList)
    await flushPromises()
    expect(headings(wrapper)[0]).toBe('Pinned')
    expect(idsIn(wrapper, 'pinned')).toEqual(['prices', 'pointBuy'])
    await wrapper.get('[data-filter="gms"]').trigger('click')
    expect(idsIn(wrapper, 'pinned')).toEqual(['prices', 'pointBuy'])
  })

  it('pins and unpins from a row without navigating', async () => {
    const wrapper = await mountSuspended(ToolMenuList, { attachTo: document.body })
    const push = vi.spyOn(useRouter(), 'push')
    expect(wrapper.find('[data-group="pinned"]').exists()).toBe(false)
    const button = toggle(wrapper, 'live', 'diceRoller')
    expect(button.attributes('aria-label')).toBe('Pin Dice roller')

    await button.trigger('click')
    expect(button.attributes('aria-pressed')).toBe('true')
    expect(button.attributes('aria-label')).toBe('Unpin Dice roller')
    expect(idsIn(wrapper, 'pinned')).toEqual(['diceRoller'])
    expect(idsIn(wrapper, 'live')).toContain('diceRoller')

    // The pinned row disappears, so the focus moves to the toggle in its category
    await toggle(wrapper, 'pinned', 'diceRoller').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-group="pinned"]').exists()).toBe(false)
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(document.activeElement).toBe(button.element)
    expect(push).not.toHaveBeenCalled()
    push.mockRestore()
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
