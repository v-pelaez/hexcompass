import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ToolFilter from './ToolFilter.vue'

describe('ToolFilter', () => {
  it('shows the counts, marks the active filter and emits the change', async () => {
    const wrapper = await mountSuspended(ToolFilter, { props: { modelValue: 'all', counts: { all: 9, players: 4, gms: 8 } } })
    const chips = wrapper.findAll('button')
    expect(chips.map(chip => chip.text())).toEqual(['All 9', 'Players 4', 'Game Masters 8'])
    expect(chips[0]!.attributes('aria-pressed')).toBe('true')
    expect(chips[1]!.attributes('aria-pressed')).toBe('false')
    await chips[2]!.trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['gms'])
  })
})
