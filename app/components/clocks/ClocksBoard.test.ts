import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ClocksBoard from './ClocksBoard.vue'

describe('ClocksBoard', () => {
  beforeEach(() => window.localStorage.clear())

  it('añade un reloj, lo rellena con +/- y expone la etiqueta accesible', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-6"]').trigger('click')
    await wrapper.get('[data-testid="plus"]').trigger('click')
    await wrapper.get('[data-testid="plus"]').trigger('click')
    await wrapper.get('[data-testid="plus"]').trigger('click')
    expect(wrapper.get('[data-testid="clock-label"]').text()).toBe('3 of 6')
    expect(wrapper.get('[data-testid="clock-svg"]').attributes('aria-label')).toContain('3 of 6')
    const stored = JSON.parse(window.localStorage.getItem('tool-state:progressClocks')!)
    expect(stored.data.clocks[0]).toMatchObject({ segments: 6, filled: 3 })
  })

  it('pulsar un segmento rellena y el último relleno vacía', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    await wrapper.findAll('[data-testid="segment"]')[2]!.trigger('click')
    expect(wrapper.get('[data-testid="clock-label"]').text()).toBe('3 of 4')
    await wrapper.findAll('[data-testid="segment"]')[2]!.trigger('click')
    expect(wrapper.get('[data-testid="clock-label"]').text()).toBe('2 of 4')
  })

  it('rechaza segmentos personalizados fuera de 2-12', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="custom"]').setValue('13')
    expect(wrapper.get('[data-testid="add-custom"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-testid="custom"]').setValue('12')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.findAll('[data-testid="segment"]')).toHaveLength(12)
  })

  it('avanza y retrocede todos, deshabilitando los botones sin efecto', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    await wrapper.get('[data-testid="add-8"]').trigger('click')
    expect(wrapper.get('[data-testid="rewind-all"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-testid="advance-all"]').trigger('click')
    expect(wrapper.findAll('[data-testid="clock-label"]').map(el => el.text())).toEqual(['1 of 4', '1 of 8'])
    await wrapper.get('[data-testid="rewind-all"]').trigger('click')
    expect(wrapper.findAll('[data-testid="clock-label"]').map(el => el.text())).toEqual(['0 of 4', '0 of 8'])
    expect(wrapper.get('[data-testid="rewind-all"]').attributes('disabled')).toBeDefined()
  })

  it('reordena con el teclado desde el asa y lo anuncia', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    await wrapper.get('[data-testid="add-8"]').trigger('click')
    expect(wrapper.find('[data-testid="move-up"]').exists()).toBe(false)
    await wrapper.findAll('[data-testid="handle"]')[1]!.trigger('keydown', { key: 'ArrowUp' })
    expect(wrapper.findAll('[data-testid="clock-size"]')[0]!.element).toHaveProperty('value', '8')
    expect(wrapper.get('[data-testid="announcer"]').text()).toBe('Clock 2 moved to position 1 of 2')
    const stored = JSON.parse(window.localStorage.getItem('tool-state:progressClocks')!)
    expect(stored.data.clocks[0].segments).toBe(8)
  })

  it('elimina', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    await wrapper.get('[data-testid="add-8"]').trigger('click')
    await wrapper.findAll('[data-testid="delete"]')[0]!.trigger('click')
    expect(wrapper.findAll('[data-testid="clock"]')).toHaveLength(1)
  })

  it('restaura el estado guardado y normaliza filled al importar', async () => {
    window.localStorage.setItem('tool-state:progressClocks', JSON.stringify({ version: 1, data: { clocks: [{ id: 'a', name: 'X', segments: 4, filled: 9 }] } }))
    const wrapper = await mountSuspended(ClocksBoard)
    expect(wrapper.get('[data-testid="clock-label"]').text()).toBe('4 of 4')
  })

  it('arrastrar el asa reordena aunque el puntero salga del asa y guarda al soltar', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    await wrapper.get('[data-testid="add-6"]').trigger('click')
    const names = () => wrapper.findAll('[data-testid="clock-name"]').map(input => (input.element as HTMLInputElement).value)
    const before = names()
    await wrapper.findAll('[data-testid="handle"]')[0]!.trigger('pointerdown', { button: 0, pointerType: 'mouse' })
    // El puntero se mueve sobre window (no sobre el asa) hasta debajo del último reloj
    window.dispatchEvent(new MouseEvent('pointermove', { clientY: 99999 }))
    await nextTick()
    window.dispatchEvent(new Event('pointerup'))
    await nextTick()
    expect(names()).toEqual([before[1], before[0]])
    const stored = JSON.parse(window.localStorage.getItem('tool-state:progressClocks')!)
    expect(stored.data.clocks.map((clock: { name: string }) => clock.name)).toEqual([before[1], before[0]])
  })

  it('cancelar el arrastre no cambia el orden', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    await wrapper.get('[data-testid="add-6"]').trigger('click')
    const names = () => wrapper.findAll('[data-testid="clock-name"]').map(input => (input.element as HTMLInputElement).value)
    const before = names()
    await wrapper.findAll('[data-testid="handle"]')[0]!.trigger('pointerdown', { button: 0, pointerType: 'mouse' })
    window.dispatchEvent(new MouseEvent('pointermove', { clientY: 99999 }))
    window.dispatchEvent(new Event('pointercancel'))
    await nextTick()
    expect(names()).toEqual(before)
  })
})
