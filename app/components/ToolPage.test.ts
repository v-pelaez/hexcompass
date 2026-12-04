import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ToolPage from './ToolPage.vue'

const systems = [
  { id: 'a', names: { en: 'Alpha' }, attribution: { source: 'SRD 5.1', license: 'CC-BY-4.0', url: 'https://example.com', text: { en: 'Alpha text' } } },
  { id: 'b', names: { en: 'Beta' } },
]
const props = { title: 'Dice', lead: 'Roll them.', audienceKey: 'nav.players', toolId: 'diceRoller' }

describe('ToolPage', () => {
  it('muestra cabecera, barra de herramientas y deja el resultado antes que los datos', async () => {
    const wrapper = await mountSuspended(ToolPage, { props, slots: { default: 'INPUTS', result: 'RESULT' } })
    expect(wrapper.get('h1').text()).toBe('Dice')
    expect(wrapper.get('[data-testid="toolbar"]').findAll('button')).toHaveLength(3)
    expect(wrapper.find('[data-testid="system-picker"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="attribution"]').exists()).toBe(false)
    const html = wrapper.html()
    expect(html.indexOf('RESULT')).toBeLessThan(html.indexOf('INPUTS'))
  })

  it('muestra el icono de la herramienta, el enlace a Inicio y la audiencia', async () => {
    const wrapper = await mountSuspended(ToolPage, { props })
    expect(wrapper.get('[data-testid="tool-icon"] svg').attributes('aria-hidden')).toBe('true')
    expect(wrapper.find('[data-testid="home-link"] svg').exists()).toBe(true)
    expect(wrapper.get('[data-audience]').attributes('data-audience')).toBe('both')
    for (const id of ['export', 'import', 'reset']) expect(wrapper.get(`[data-testid="${id}"] svg`).attributes('aria-hidden')).toBe('true')
  })

  it('pide confirmación inline antes de restablecer', async () => {
    const wrapper = await mountSuspended(ToolPage, { props })
    await wrapper.get('[data-testid="reset"]').trigger('click')
    await wrapper.get('[data-testid="reset-cancel"]').trigger('click')
    expect(wrapper.emitted('reset')).toBeUndefined()
    await wrapper.get('[data-testid="reset"]').trigger('click')
    await wrapper.get('[data-testid="reset-confirm"]').trigger('click')
    expect(wrapper.emitted('reset')).toHaveLength(1)
    expect(wrapper.find('[data-testid="reset-bar"]').exists()).toBe(false)
  })

  it('muestra el error de importación y la atribución del sistema', async () => {
    const wrapper = await mountSuspended(ToolPage, { props: { ...props, systems, systemId: 'a', importError: 'Bad file' } })
    expect(wrapper.get('[data-testid="import-error"]').text()).toContain('Bad file')
    expect(wrapper.get('[data-testid="attribution"]').text()).toContain('Alpha text')
    await wrapper.findAll('[data-testid="system-picker"] button')[1]!.trigger('click')
    expect(wrapper.emitted('update:systemId')?.[0]).toEqual(['b'])
  })
})
