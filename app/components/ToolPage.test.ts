import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { enableAutoUnmount } from '@vue/test-utils'
import ToolPage from './ToolPage.vue'

enableAutoUnmount(afterEach)

const systems = [
  { id: 'a', names: { en: 'Alpha' }, attribution: { source: 'SRD 5.1', license: 'CC-BY-4.0', url: 'https://example.com', text: { en: 'Alpha text' } } },
  { id: 'b', names: { en: 'Beta' } },
  { id: 'c', names: { en: 'Gamma' }, attribution: { source: 'HexCompass', license: 'CC-BY-4.0' } },
]
const props = { title: 'Dice', lead: 'Roll them.', audienceKey: 'nav.players', toolId: 'diceRoller' }

describe('ToolPage', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['pinned-tools', 'pinned-tools-stored'])
  })

  it('shows header and toolbar, and places the inputs before the result', async () => {
    const wrapper = await mountSuspended(ToolPage, { props, slots: { default: 'INPUTS', result: 'RESULT' } })
    expect(wrapper.get('h1').text()).toBe('Dice')
    const buttons = wrapper.get('[data-testid="toolbar"]').findAll('button:not([aria-expanded])')
    expect(buttons).toHaveLength(4)
    expect(buttons[0]!.attributes('data-testid')).toBe('pin-current')
    expect(buttons[1]!.attributes('data-testid')).toBe('export')
    expect(wrapper.find('[data-testid="system-picker"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="attribution"]').exists()).toBe(false)
    const html = wrapper.html()
    expect(html.indexOf('INPUTS')).toBeLessThan(html.indexOf('RESULT'))
  })

  it('shows the tool icon, the Home link and the audience', async () => {
    const wrapper = await mountSuspended(ToolPage, { props })
    expect(wrapper.get('[data-testid="tool-icon"] svg').attributes('aria-hidden')).toBe('true')
    expect(wrapper.find('[data-testid="home-link"] svg').exists()).toBe(true)
    expect(wrapper.get('[data-audience]').attributes('data-audience')).toBe('both')
    for (const id of ['export', 'import', 'reset']) expect(wrapper.get(`[data-testid="${id}"] svg`).attributes('aria-hidden')).toBe('true')
  })

  it('has icon buttons with an accessible name and a tooltip, and a one-line description', async () => {
    const wrapper = await mountSuspended(ToolPage, { props })
    for (const [id, name] of [['export', 'Export'], ['import', 'Import'], ['reset', 'Reset']] as const) {
      const button = wrapper.get(`[data-testid="${id}"]`)
      expect(button.attributes('aria-label')).toBe(name)
      expect(button.attributes('title')).toBe(name)
      expect(button.text()).toBe('')
    }
    expect(wrapper.get('[data-testid="lead"]').classes()).toContain('truncate')
  })

  it('does not draw the breadcrumb but keeps it for assistive technology', async () => {
    const wrapper = await mountSuspended(ToolPage, { props })
    expect(wrapper.get('nav').classes()).toContain('sr-only')
  })

  it('renders the stage and history slots, and nothing when they are empty', async () => {
    const empty = await mountSuspended(ToolPage, { props, slots: { default: 'INPUTS' } })
    expect(empty.find('[data-testid="stage"]').exists()).toBe(false)
    expect(empty.find('[data-testid="history"]').exists()).toBe(false)
    expect(empty.get('[data-testid="inputs"]').element.parentElement!.className).toContain('lg:col-span-2')
    const full = await mountSuspended(ToolPage, { props, slots: { default: 'INPUTS', stage: 'STAGE', result: 'RESULT', history: 'HISTORY' } })
    const html = full.html()
    expect(html.indexOf('STAGE')).toBeLessThan(html.indexOf('INPUTS'))
    expect(html.indexOf('INPUTS')).toBeLessThan(html.indexOf('RESULT'))
    expect(html.indexOf('RESULT')).toBeLessThan(html.indexOf('HISTORY'))
    expect(full.get('[data-testid="history"]').classes()).toEqual(expect.arrayContaining(['max-h-[220px]', 'overflow-y-auto']))
    expect(full.get('[data-testid="history"]').classes()).not.toContain('lg:sticky')
    expect(full.get('[data-testid="result"]').classes()).toContain('lg:sticky')
  })

  it('uses a dropdown for more than 3 systems below 1024 px', async () => {
    const original = window.matchMedia
    window.matchMedia = (() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
    const many = [...systems, { id: 'd', names: { en: 'Delta' } }]
    const wrapper = await mountSuspended(ToolPage, { props: { ...props, systems: many, systemId: 'a' } })
    const picker = wrapper.get('[data-testid="system-picker"]')
    await picker.get('[data-testid="choice-select"]').setValue('d')
    expect(wrapper.emitted('update:systemId')?.[0]).toEqual(['d'])
    window.matchMedia = original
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

  it('pins and unpins the current tool from the toolbar', async () => {
    const wrapper = await mountSuspended(ToolPage, { props })
    const button = wrapper.get('[data-testid="pin-current"]')
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(button.text()).toContain('Pin this tool')
    expect(button.text()).toContain('Pin')

    await button.trigger('click')
    expect(button.attributes('aria-pressed')).toBe('true')
    expect(button.text()).toBe('Pinned')
    expect(useState<string[]>('pinned-tools').value).toContain('diceRoller')

    await button.trigger('click')
    expect(button.attributes('aria-pressed')).toBe('false')
    expect(useState<string[]>('pinned-tools').value).not.toContain('diceRoller')
  })

  it('announces when the pin limit refuses pinning the current tool', async () => {
    useState<string[]>('pinned-tools').value = Array.from({ length: 9 }, (_, index) => `other-${index}`)
    const wrapper = await mountSuspended(ToolPage, { props })
    const status = wrapper.get('[data-testid="pin-limit"]')
    expect(status.attributes('role')).toBe('status')
    expect(status.text()).toBe('')

    await wrapper.get('[data-testid="pin-current"]').trigger('click')
    expect(wrapper.get('[data-testid="pin-current"]').attributes('aria-pressed')).toBe('false')
    expect(status.text()).toContain('up to 9')
  })
})
