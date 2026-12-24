import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ToolFilter from './ToolFilter.vue'

describe('ToolFilter', () => {
  it('renders a segmented track with counts, active state and emits changes', async () => {
    const wrapper = await mountSuspended(ToolFilter, { props: { modelValue: 'all', counts: { all: 9, players: 4, gms: 8 } } })
    const group = wrapper.get('[role="group"]')
    expect(group.classes()).toEqual(expect.arrayContaining(['grid', 'grid-cols-3', 'sm:inline-flex', 'bg-sunken']))

    const chips = wrapper.findAll('button')
    expect(chips.map(chip => chip.text())).toEqual(['All 9', 'Players 4', 'Game Masters 8'])
    expect(chips.map(chip => chip.attributes('data-filter'))).toEqual(['all', 'players', 'gms'])
    expect(chips[0]!.attributes('aria-pressed')).toBe('true')
    expect(chips[0]!.classes()).toEqual(expect.arrayContaining(['bg-raised', 'text-fg', 'font-semibold']))
    expect(chips[1]!.attributes('aria-pressed')).toBe('false')
    expect(chips[1]!.classes()).toContain('text-muted')
    expect(wrapper.findAll('.tabular-nums')).toHaveLength(3)

    await chips[2]!.trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['gms'])
  })
})
