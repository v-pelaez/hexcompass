import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import GeneratorsPanel from './GeneratorsPanel.vue'

describe('GeneratorsPanel', () => {
  beforeEach(() => window.localStorage.clear())

  it('tira la receta, bloquea un campo y persiste el estado', async () => {
    const wrapper = await mountSuspended(GeneratorsPanel)
    expect(wrapper.find('[data-testid="field-row"]').exists()).toBe(false)
    await wrapper.get('[data-testid="recipe"]').setValue('tavern')
    await wrapper.get('[data-testid="roll"]').trigger('click')
    const rows = wrapper.findAll('[data-testid="field-row"]')
    expect(rows.length).toBeGreaterThan(0)
    const lock = wrapper.get('[data-testid="lock-name"]')
    await lock.trigger('click')
    expect(lock.attributes('aria-pressed')).toBe('true')
    const kept = wrapper.get('[data-testid="field-value"]').text()
    for (let i = 0; i < 5; i++) await wrapper.get('[data-testid="roll"]').trigger('click')
    expect(wrapper.get('[data-testid="field-value"]').text()).toBe(kept)
    const stored = JSON.parse(window.localStorage.getItem('tool-state:tableGenerators')!)
    expect(stored.data.locked).toEqual(['name'])
    expect(stored.data.result.fields.length).toBeGreaterThan(0)
  })

  it('copia texto plano', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const wrapper = await mountSuspended(GeneratorsPanel)
    await wrapper.get('[data-testid="roll"]').trigger('click')
    await wrapper.get('[data-testid="copy"]').trigger('click')
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(writeText.mock.calls[0]![0]).toMatch(/^.+\n.+: .+/)
  })

  it('tira una lista suelta', async () => {
    const wrapper = await mountSuspended(GeneratorsPanel)
    await wrapper.get('[data-testid="roll-single"]').trigger('click')
    expect(wrapper.get('[data-testid="single-value"]').text()).not.toBe('')
  })
})
