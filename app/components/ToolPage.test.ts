import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ToolPage from './ToolPage.vue'

const systems = [
  { id: 'a', names: { en: 'Alpha' }, attribution: { source: 'SRD 5.1', license: 'CC-BY-4.0', url: 'https://example.com', text: { en: 'Alpha text' } } },
  { id: 'b', names: { en: 'Beta' } },
  { id: 'c', names: { en: 'Gamma' }, attribution: { source: 'HexCompass', license: 'CC-BY-4.0' } },
]
const props = { title: 'Dice', lead: 'Roll them.', audienceKey: 'nav.players', toolId: 'diceRoller' }

describe('ToolPage', () => {
  it('shows header and toolbar, and places the result before the inputs', async () => {
    const wrapper = await mountSuspended(ToolPage, { props, slots: { default: 'INPUTS', result: 'RESULT' } })
    expect(wrapper.get('h1').text()).toBe('Dice')
    expect(wrapper.get('[data-testid="toolbar"]').findAll('button:not([aria-expanded])')).toHaveLength(3)
    expect(wrapper.find('[data-testid="system-picker"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="attribution"]').exists()).toBe(false)
    const html = wrapper.html()
    expect(html.indexOf('RESULT')).toBeLessThan(html.indexOf('INPUTS'))
  })

  it('shows the tool icon, the Home link and the audience', async () => {
    const wrapper = await mountSuspended(ToolPage, { props })
    expect(wrapper.get('[data-testid="tool-icon"] svg').attributes('aria-hidden')).toBe('true')
    expect(wrapper.find('[data-testid="home-link"] svg').exists()).toBe(true)
    expect(wrapper.get('[data-audience]').attributes('data-audience')).toBe('both')
    for (const id of ['export', 'import', 'reset']) expect(wrapper.get(`[data-testid="${id}"] svg`).attributes('aria-hidden')).toBe('true')
  })

  it('explains saving and backups in the toolbar', async () => {
    const wrapper = await mountSuspended(ToolPage, { props })
    const toolbar = wrapper.get('[data-testid="toolbar"]')
    expect(toolbar.get('button[aria-expanded]').attributes('aria-label')).toBe('Help: Saving and backups')
    expect(toolbar.get('[role="tooltip"]').text()).toContain('saved automatically in this browser')
    expect(toolbar.get('[role="tooltip"]').text()).toContain('.json')
  })

  it('asks for inline confirmation before resetting', async () => {
    const wrapper = await mountSuspended(ToolPage, { props })
    await wrapper.get('[data-testid="reset"]').trigger('click')
    await wrapper.get('[data-testid="reset-cancel"]').trigger('click')
    expect(wrapper.emitted('reset')).toBeUndefined()
    await wrapper.get('[data-testid="reset"]').trigger('click')
    await wrapper.get('[data-testid="reset-confirm"]').trigger('click')
    expect(wrapper.emitted('reset')).toHaveLength(1)
    expect(wrapper.find('[data-testid="reset-bar"]').exists()).toBe(false)
  })

  it('shows the import error and the system attribution', async () => {
    const wrapper = await mountSuspended(ToolPage, { props: { ...props, systems, systemId: 'a', importError: 'Bad file' } })
    expect(wrapper.get('[data-testid="import-error"]').text()).toContain('Bad file')
    expect(wrapper.get('[data-testid="attribution"]').text()).toContain('Alpha text')
    await wrapper.findAll('[data-testid="system-picker"] button')[1]!.trigger('click')
    expect(wrapper.emitted('update:systemId')?.[0]).toEqual(['b'])
  })

  it('shows a short attribution line for a profile without text or url', async () => {
    const wrapper = await mountSuspended(ToolPage, { props: { ...props, systems, systemId: 'c' } })
    const line = wrapper.get('[data-testid="attribution"]')
    expect(line.text()).toBe('HexCompass · CC-BY-4.0')
    expect(line.find('a').exists()).toBe(false)
  })
})
