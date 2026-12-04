import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { useRouter } from '#imports'
import PointBuyCalculator from './PointBuyCalculator.vue'

const KEY = 'tool-state:pointBuy:agnostic'
const stored = (key: string) => JSON.parse(window.localStorage.getItem(key)!)

describe('PointBuyCalculator', () => {
  beforeEach(() => window.localStorage.clear())

  it('los pasos suben y bajan y el presupuesto se actualiza', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'dnd5e-2024' } })
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('27')
    expect(wrapper.get('[data-testid="dec-str"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-testid="inc-str"]').trigger('click')
    expect(wrapper.get('[data-testid="score-str"]').text()).toBe('9')
    expect(wrapper.get('[data-testid="spent"]').text()).toBe('1')
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('26')
    expect(wrapper.get('[data-testid="mod-str"]').text()).toBe('-1')
    await wrapper.get('[data-testid="dec-str"]').trigger('click')
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('27')
  })

  it('desactiva + en el máximo y cuando no alcanza el presupuesto', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'dnd5e-2024' } })
    for (let i = 0; i < 7; i++) await wrapper.get('[data-testid="inc-str"]').trigger('click')
    expect(wrapper.get('[data-testid="score-str"]').text()).toBe('15')
    expect(wrapper.get('[data-testid="inc-str"]').attributes('disabled')).toBeDefined()
    for (let i = 0; i < 7; i++) await wrapper.get('[data-testid="inc-dex"]').trigger('click')
    for (let i = 0; i < 6; i++) await wrapper.get('[data-testid="inc-con"]').trigger('click')
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('2')
    for (let i = 0; i < 2; i++) await wrapper.get('[data-testid="inc-int"]').trigger('click')
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('0')
    expect(wrapper.get('[data-testid="inc-wis"]').attributes('disabled')).toBeDefined()
  })

  it('persiste las puntuaciones por sistema', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'dnd5e-2014' } })
    await wrapper.get('[data-testid="inc-wis"]').trigger('click')
    expect(stored('tool-state:pointBuy:dnd5e-2014').data.scores.wis).toBe(9)
    expect(window.localStorage.getItem('tool-state:pointBuy:dnd5e-2024')).toBeNull()
  })

  it('reglas propias inválidas muestran errores y desactivan calculadora', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    expect(wrapper.find('[data-testid="error-budget"]').exists()).toBe(false)
    await wrapper.get('[data-testid="rules-budget"]').setValue('abc')
    expect(wrapper.get('[data-testid="error-budget"]').text()).not.toBe('')
    expect(wrapper.get('[data-testid="rules-budget"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('[data-testid="invalid-result"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="inc-str"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="dec-str"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-testid="rules-budget"]').setValue('10')
    expect(wrapper.find('[data-testid="invalid-result"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('10')
  })

  it('editar límites y tabla de costes actualiza la calculadora', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    await wrapper.get('[data-testid="rules-maxScore"]').setValue('16')
    expect(wrapper.get('[data-testid="error-costTable"]').text()).not.toBe('')
    expect(wrapper.get('[data-testid="inc-str"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-testid="cost-input-16"]').setValue('12')
    expect(wrapper.find('[data-testid="error-costTable"]').exists()).toBe(false)
    await wrapper.get('[data-testid="cost-input-9"]').setValue('3')
    await wrapper.get('[data-testid="inc-str"]').trigger('click')
    expect(wrapper.get('[data-testid="remaining"]').text()).toBe('24')
    // Rango inválido
    await wrapper.get('[data-testid="rules-minScore"]').setValue('20')
    expect(wrapper.get('[data-testid="error-maxScore"]').text()).not.toBe('')
  })

  it('modificador con tabla exige cubrir el rango', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    await wrapper.get('[data-testid="modifier-model"]').setValue('table')
    expect(wrapper.get('[data-testid="error-modifier"]').text()).not.toBe('')
    for (let score = 8; score <= 15; score++) await wrapper.get(`[data-testid="mod-input-${score}"]`).setValue(String(score - 8))
    expect(wrapper.find('[data-testid="error-modifier"]').exists()).toBe(false)
    await wrapper.get('[data-testid="inc-str"]').trigger('click')
    expect(wrapper.get('[data-testid="mod-str"]').text()).toBe('+1')
  })

  it('añadir, renombrar y quitar atributos', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    await wrapper.get('[data-testid="inc-str"]').trigger('click')
    await wrapper.get('[data-testid="key-0"]').setValue('might')
    expect(wrapper.get('[data-testid="score-might"]').text()).toBe('9')
    await wrapper.get('[data-testid="add-key"]').trigger('click')
    expect(wrapper.findAll('[data-testid^="row-"]')).toHaveLength(7)
    await wrapper.get('[data-testid="key-1"]').setValue('might')
    expect(wrapper.get('[data-testid="error-attributeKeys"]').text()).not.toBe('')
    await wrapper.get('[data-testid="remove-key-1"]').trigger('click')
    expect(wrapper.find('[data-testid="error-attributeKeys"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-testid^="row-"]')).toHaveLength(6)
  })

  it('las reglas propias sobreviven a recargar y a exportar/importar', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    await wrapper.get('[data-testid="rules-budget"]').setValue('30')
    await wrapper.get('[data-testid="inc-str"]').trigger('click')
    const saved = window.localStorage.getItem(KEY)!
    expect(stored(KEY).data.rules.budget).toBe('30')

    const reloaded = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    expect((reloaded.get('[data-testid="rules-budget"]').element as HTMLInputElement).value).toBe('30')
    expect(reloaded.get('[data-testid="score-str"]').text()).toBe('9')

    window.localStorage.clear()
    const fresh = await mountSuspended(PointBuyCalculator, { props: { systemId: 'agnostic' } })
    expect((fresh.get('[data-testid="rules-budget"]').element as HTMLInputElement).value).toBe('27')
    const input = fresh.get('[data-testid="import-input"]').element as HTMLInputElement
    const file = new File([saved], 'pointBuy-agnostic.json', { type: 'application/json' })
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    await fresh.get('[data-testid="import-input"]').trigger('change')
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect((fresh.get('[data-testid="rules-budget"]').element as HTMLInputElement).value).toBe('30')
    expect(fresh.get('[data-testid="score-str"]').text()).toBe('9')
  })

  it('personalizar copia las reglas del perfil al modo propio', async () => {
    const wrapper = await mountSuspended(PointBuyCalculator, { props: { systemId: 'dnd5e-2014' } })
    await wrapper.get('[data-testid="inc-str"]').trigger('click')
    await wrapper.get('[data-testid="customize"]').trigger('click')
    const copy = stored(KEY).data
    expect(copy.rules.budget).toBe('27')
    expect(copy.rules.costTable['15']).toBe('9')
    expect(copy.scores.str).toBe(9)
    // Espera a que termine la navegación: si acaba tras cerrar el entorno, vue-router lanza un rechazo sin manejar (falla en CI lento)
    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toContain('/agnostic/'))
  })
})
