import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import SearchSelect from './SearchSelect.vue'

const options = [
  { id: 'dragon', label: 'Dragón rojo', detail: 'CR 10', icon: 'zap' as const },
  { id: 'dragonfly', label: 'Dragonfly', detail: 'CR 0' },
  { id: 'goblin', label: 'Goblin', detail: 'CR 1/4' },
  { id: 'wolf', label: 'Wolf' },
]

function mountIt(extra: Record<string, unknown> = {}) {
  return mountSuspended(SearchSelect, { props: { options, label: 'Add creature', placeholder: 'Search creatures by name', ...extra }, attachTo: document.body })
}

describe('SearchSelect', () => {
  it('exposes the combobox pattern', async () => {
    const wrapper = await mountIt()
    const input = wrapper.get('input')
    expect(input.attributes('role')).toBe('combobox')
    expect(input.attributes('aria-expanded')).toBe('false')
    expect(input.attributes('placeholder')).toBe('Search creatures by name')
    expect(wrapper.get('label').text()).toBe('Add creature')
    const list = wrapper.get('[role=listbox]')
    expect(input.attributes('aria-controls')).toBe(list.attributes('id'))
    expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'))
    wrapper.unmount()
  })

  it('filters ignoring case and accents and puts prefix matches first', async () => {
    const wrapper = await mountIt()
    await wrapper.get('input').setValue('DRAGON')
    const items = wrapper.findAll('[role=option]')
    expect(items.map(i => i.text())).toEqual(['Dragón rojoCR 10', 'DragonflyCR 0'])
    expect(items[0]!.get('b').text()).toBe('Dragón')
    expect(wrapper.get('input').attributes('aria-expanded')).toBe('true')
    wrapper.unmount()
  })

  it('keeps only options inside the listbox and keeps focus when pressing the list', async () => {
    const wrapper = await mountIt()
    await wrapper.get('input').setValue('zzz')
    const list = wrapper.get('[role=listbox]')
    expect(list.findAll('li').every(li => li.attributes('role') === 'option')).toBe(true)
    expect(list.element.contains(wrapper.get('[data-empty]').element)).toBe(false)
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    wrapper.get('[data-empty]').element.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    wrapper.unmount()
  })

  it('announces the number of results politely', async () => {
    const wrapper = await mountIt()
    await wrapper.get('input').setValue('o')
    const status = wrapper.get('[role=status]')
    expect(status.attributes('aria-live')).toBe('polite')
    expect(status.text()).toBe('4 matches')
    await wrapper.get('input').setValue('goblin')
    expect(status.text()).toBe('1 match')
    await wrapper.get('input').setValue('zzz')
    expect(status.text()).toBe('No matches')
    wrapper.unmount()
  })

  it('works with the keyboard alone: open, move, choose', async () => {
    const wrapper = await mountIt()
    const input = wrapper.get('input')
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(input.attributes('aria-expanded')).toBe('true')
    const ids = wrapper.findAll('[role=option]').map(o => o.attributes('id'))
    expect(input.attributes('aria-activedescendant')).toBe(ids[0])
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(input.attributes('aria-activedescendant')).toBe(ids[1])
    expect(wrapper.findAll('[role=option]')[1]!.attributes('aria-selected')).toBe('true')
    await input.trigger('keydown', { key: 'ArrowUp' })
    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(input.attributes('aria-activedescendant')).toBe(ids[3])
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('select')?.[0]).toEqual(['wolf'])
    expect(input.attributes('aria-expanded')).toBe('false')
    expect((input.element as HTMLInputElement).value).toBe('')
    wrapper.unmount()
  })

  it('Escape closes and clears the text', async () => {
    const wrapper = await mountIt()
    const input = wrapper.get('input')
    await input.setValue('gob')
    await input.trigger('keydown', { key: 'Escape' })
    expect(input.attributes('aria-expanded')).toBe('false')
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(wrapper.emitted('select')).toBeUndefined()
    wrapper.unmount()
  })

  it('Enter on a list without results does not emit', async () => {
    const wrapper = await mountIt()
    await wrapper.get('input').setValue('zzz')
    await wrapper.get('input').trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('select')).toBeUndefined()
    wrapper.unmount()
  })

  it('a click chooses an option', async () => {
    const wrapper = await mountIt()
    await wrapper.get('input').setValue('gob')
    await wrapper.get('[role=option]').trigger('click')
    expect(wrapper.emitted('select')?.[0]).toEqual(['goblin'])
    wrapper.unmount()
  })

  it('trims the list and asks to keep typing', async () => {
    const wrapper = await mountIt({ limit: 2 })
    await wrapper.get('input').setValue('o')
    expect(wrapper.findAll('[role=option]')).toHaveLength(2)
    expect(wrapper.get('[data-truncated]').text()).toContain('Keep typing')
    wrapper.unmount()
  })

  it('option icons are decorative', async () => {
    const wrapper = await mountIt()
    await wrapper.get('input').trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.get('[role=option] svg').attributes('aria-hidden')).toBe('true')
    wrapper.unmount()
  })
})
