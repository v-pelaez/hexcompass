import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import DieFace from './DieFace.vue'

const mountDie = (sides: number, value: number, kept = true) => mountSuspended(DieFace, { props: { sides, value, kept } })

describe('DieFace', () => {
  it.each([
    [4, 'polygon', '30,6 55,50 5,50'],
    [8, 'polygon', '30,4 55,30 30,56 5,30'],
    [10, 'polygon', '30,4 54,26 30,56 6,26'],
    [12, 'polygon', '30,5 54,22 45,52 15,52 6,22'],
    [20, 'polygon', '30,4 53,17 53,43 30,56 7,43 7,17'],
  ])('draws a d%i as its own %s', async (sides, tag, points) => {
    const wrapper = await mountDie(sides, 2)
    expect(wrapper.get(tag).attributes('points')).toBe(points)
    expect(wrapper.find('polyline').exists()).toBe(sides === 20)
  })

  it('draws a d6 as a rounded square and other dice as a circle', async () => {
    expect((await mountDie(6, 2)).get('rect').attributes('rx')).toBe('8')
    for (const sides of [100, 7]) expect((await mountDie(sides, 2)).find('circle').exists()).toBe(true)
  })

  it.each([
    [20, 20, true, 'max', 'd20: 20, Critical'],
    [20, 1, true, 'min', 'd20: 1, Natural 1'],
    [20, 20, false, 'dropped', 'd20: 20, dropped'],
    [20, 7, true, 'normal', 'd20: 7'],
    [1, 1, true, 'normal', 'd1: 1'],
  ])('d%i showing %i (kept: %s) is %s', async (sides, value, kept, state, description) => {
    const wrapper = await mountDie(sides, value, kept)
    expect(wrapper.attributes('data-state')).toBe(state)
    expect(wrapper.get('.sr-only').text()).toBe(description)
    expect(wrapper.get('text').classes().includes('line-through')).toBe(state === 'dropped')
  })
})
