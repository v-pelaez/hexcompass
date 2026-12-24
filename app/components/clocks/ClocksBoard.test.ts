import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ClocksBoard from './ClocksBoard.vue'
import { clocksStateSchema } from './clocksState.ts'

describe('ClocksBoard', () => {
  beforeEach(() => window.localStorage.clear())

  // The layout itself is checked in a browser; here, that the clocks are not in the narrow side column
  it('shows the empty state and the clocks across the page width, with no result column', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    expect(wrapper.find('[data-testid="result"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="clock-area"] [data-testid="empty"]').exists()).toBe(true)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    const list = wrapper.get('[data-testid="clock-area"] [data-testid="clock-list"]')
    expect(list.findAll('[data-testid="clock"]')).toHaveLength(1)
    expect(list.classes()).toContain('md:grid-cols-2')
    expect(wrapper.find('[data-testid="result"]').exists()).toBe(false)
  })

  // Two cards per row: the column under the pointer decides the place
  it('dragging picks the clock under the pointer in a two-column grid', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    for (let i = 0; i < 4; i++) await wrapper.get('[data-testid="add-4"]').trigger('click')
    const names = () => wrapper.findAll('[data-testid="clock-name"]').map(input => (input.element as HTMLInputElement).value)
    const [a, b, c, d] = names()
    wrapper.findAll('[data-testid="clock"]').forEach((card, i) => {
      const rect = new DOMRect((i % 2) * 110, Math.floor(i / 2) * 110, 100, 100)
      card.element.getBoundingClientRect = () => rect
    })
    await wrapper.findAll('[data-testid="handle"]')[0]!.trigger('pointerdown', { button: 0, pointerType: 'mouse' })
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 150, clientY: 150 }))
    window.dispatchEvent(new Event('pointerup'))
    await nextTick()
    expect(names()).toEqual([b, c, d, a])
  })

  it('adds a clock, fills it with +/- and exposes the accessible label', async () => {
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

  it('clicking a segment fills it and clicking the last filled one empties it', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    await wrapper.findAll('[data-testid="segment"]')[2]!.trigger('click')
    expect(wrapper.get('[data-testid="clock-label"]').text()).toBe('3 of 4')
    await wrapper.findAll('[data-testid="segment"]')[2]!.trigger('click')
    expect(wrapper.get('[data-testid="clock-label"]').text()).toBe('2 of 4')
  })

  const field = (wrapper: Awaited<ReturnType<typeof mountSuspended>>, testid: string) => wrapper.get(`[data-testid="${testid}"]`).element as HTMLInputElement

  it('picks any segment count for a new clock, kept within 2-12', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    const custom = wrapper.get('[data-testid="custom"]')
    expect([custom.attributes('min'), custom.attributes('max')]).toEqual(['2', '12'])
    expect(wrapper.get('label[for="clock-custom"]').text()).toBe('Custom segments (2-12)')
    for (const [typed, kept] of [['13', '12'], ['1', '2'], ['', '2'], ['7.9', '7']] as const) {
      await custom.setValue(typed)
      expect(field(wrapper, 'custom').value).toBe(kept)
    }
    await wrapper.get('[data-testid="custom-more"]').trigger('click')
    await wrapper.get('[data-testid="custom-more"]').trigger('click')
    await wrapper.get('[data-testid="custom-less"]').trigger('click')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.findAll('[data-testid="segment"]')).toHaveLength(8)
  })

  it('changes the segments of a clock with the stepper or by typing, keeping filled within them', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    await wrapper.findAll('[data-testid="segment"]')[3]!.trigger('click')
    await wrapper.get('[data-testid="clock-size-less"]').trigger('click')
    expect(stored()).toMatchObject({ segments: 3, filled: 3 })
    await wrapper.get('[data-testid="clock-size-more"]').trigger('click')
    expect(stored()).toMatchObject({ segments: 4, filled: 3 })
    await wrapper.get('[data-testid="clock-size"]').setValue('99')
    expect(stored()).toMatchObject({ segments: 12, filled: 3 })
    expect(field(wrapper, 'clock-size').value).toBe('12')
    expect(wrapper.get('[data-testid="clock-size-more"]').attributes('disabled')).toBeDefined()
    // Out of range again: the number does not change, but the typed text must not stay
    await wrapper.get('[data-testid="clock-size"]').setValue('50')
    expect(field(wrapper, 'clock-size').value).toBe('12')
    await wrapper.get('[data-testid="clock-size"]').setValue('2')
    expect(stored()).toMatchObject({ segments: 2, filled: 2 })
    expect(wrapper.get('[data-testid="clock-size-less"]').attributes('disabled')).toBeDefined()
  })

  // The real size is measured in a browser; here, that completing adds no element and no border width
  it('completing a clock only recolours it: the badge space is reserved from the start', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    const card = () => wrapper.get('[data-testid="clock"]')
    const elements = () => card().element.querySelectorAll(':not(svg *)').length
    const borders = () => card().classes().filter(name => /^border(-\d+)?$/.test(name))
    const before = { elements: elements(), borders: borders() }
    const badge = () => card().findAll('span').find(span => span.text() === 'Completed')!
    expect(badge().classes()).toContain('invisible')
    await wrapper.findAll('[data-testid="segment"]')[3]!.trigger('click')
    expect(badge().classes()).not.toContain('invisible')
    expect({ elements: elements(), borders: borders() }).toEqual(before)
  })

  it('advances and rewinds all, disabling buttons that would have no effect', async () => {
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

  it('reorders with the keyboard from the handle and announces it', async () => {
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

  it('deletes', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    await wrapper.get('[data-testid="add-8"]').trigger('click')
    await wrapper.findAll('[data-testid="delete"]')[0]!.trigger('click')
    expect(wrapper.findAll('[data-testid="clock"]')).toHaveLength(1)
  })

  it('restores the saved state and normalizes filled on import', async () => {
    window.localStorage.setItem('tool-state:progressClocks', JSON.stringify({ version: 1, data: { clocks: [{ id: 'a', name: 'X', segments: 4, filled: 9 }] } }))
    const wrapper = await mountSuspended(ClocksBoard)
    expect(wrapper.get('[data-testid="clock-label"]').text()).toBe('4 of 4')
  })

  it('dragging the handle reorders even if the pointer leaves it, and saves on drop', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    await wrapper.get('[data-testid="add-6"]').trigger('click')
    const names = () => wrapper.findAll('[data-testid="clock-name"]').map(input => (input.element as HTMLInputElement).value)
    const before = names()
    await wrapper.findAll('[data-testid="handle"]')[0]!.trigger('pointerdown', { button: 0, pointerType: 'mouse' })
    // The pointer moves over window (not over the handle) to below the last clock
    window.dispatchEvent(new MouseEvent('pointermove', { clientY: 99999 }))
    await nextTick()
    window.dispatchEvent(new Event('pointerup'))
    await nextTick()
    expect(names()).toEqual([before[1], before[0]])
    const stored = JSON.parse(window.localStorage.getItem('tool-state:progressClocks')!)
    expect(stored.data.clocks.map((clock: { name: string }) => clock.name)).toEqual([before[1], before[0]])
  })

  const stored = () => JSON.parse(window.localStorage.getItem('tool-state:progressClocks')!).data.clocks[0]

  it('changing tone and note updates and persists the clock', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    expect(wrapper.get('[data-testid="tone-neutral"]').attributes('aria-pressed')).toBe('true')
    await wrapper.get('[data-testid="tone-threat"]').trigger('click')
    await wrapper.get('[data-testid="clock-note"]').setValue('Raid')
    expect(wrapper.get('[data-testid="tone-threat"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="tone-neutral"]').attributes('aria-pressed')).toBe('false')
    expect(stored()).toMatchObject({ tone: 'threat', note: 'Raid' })
  })

  it('hovering or focusing a segment marks the slices a click would change', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    await wrapper.get('[data-testid="plus"]').trigger('click')
    await wrapper.get('[data-testid="plus"]').trigger('click')
    const segments = () => wrapper.findAll('[data-testid="segment"]')
    const marks = () => segments().map(segment => segment.attributes('data-preview') ?? '')

    await segments()[2]!.trigger('pointerenter')
    expect(marks()).toEqual(['', '', 'fill', ''])
    await wrapper.get('[data-testid="clock-svg"]').trigger('pointerleave')
    expect(marks()).toEqual(['', '', '', ''])
    await segments()[0]!.trigger('focus')
    expect(marks()).toEqual(['', 'clear', '', ''])
    // Segment 2 is the last filled one: clicking it empties it
    await segments()[1]!.trigger('focus')
    expect(marks()).toEqual(['', 'clear', '', ''])
    await segments()[1]!.trigger('blur')
    expect(marks()).toEqual(['', '', '', ''])
  })

  it('fills a segment from the keyboard', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    await wrapper.findAll('[data-testid="segment"]')[2]!.trigger('keydown', { key: 'Enter' })
    expect(stored().filled).toBe(3)
  })

  it('shows the Completed badge only when the clock is full', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    expect(wrapper.find('[data-testid="completed"]').exists()).toBe(false)
    await wrapper.findAll('[data-testid="segment"]')[3]!.trigger('click')
    expect(wrapper.get('[data-testid="completed"]').text()).toBe('Completed')
  })

  it('shows How it works collapsed by default and remembers when it is expanded or collapsed again', async () => {
    const toggle = async (wrapper: Awaited<ReturnType<typeof mountSuspended>>, open: boolean) => {
      const guide = wrapper.get('[data-testid="how-it-works"]')
      ;(guide.element as HTMLDetailsElement).open = open
      await guide.trigger('toggle')
    }
    const isOpen = (wrapper: Awaited<ReturnType<typeof mountSuspended>>) => (wrapper.get('[data-testid="how-it-works"]').element as HTMLDetailsElement).open

    const first = await mountSuspended(ClocksBoard)
    expect(isOpen(first)).toBe(false)
    await toggle(first, true)
    expect(window.localStorage.getItem('how-it-works:progressClocks')).toBe('open')

    const second = await mountSuspended(ClocksBoard)
    expect(isOpen(second)).toBe(true)
    await toggle(second, false)
    expect(window.localStorage.getItem('how-it-works:progressClocks')).toBe('closed')
  })

  it.each([
    ['guardAlarm', 'Guard alarm', 4, 'threat'],
    ['arcaneRitual', 'Arcane ritual', 6, 'project'],
    ['factionScheme', 'Faction scheme', 8, 'neutral'],
  ])('the %s template adds a clock from the add section and the empty state', async (key, name, segments, tone) => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get(`[data-testid="empty"] [data-testid="template-${key}"]`).trigger('click')
    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(false)
    await wrapper.get(`[data-testid="adder"] [data-testid="template-${key}"]`).trigger('click')
    const clocks = JSON.parse(window.localStorage.getItem('tool-state:progressClocks')!).data.clocks
    expect(clocks).toHaveLength(2)
    for (const clock of clocks) expect(clock).toMatchObject({ name, segments, tone, filled: 0 })
  })

  it('cancelling the drag does not change the order', async () => {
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

describe('clocksStateSchema', () => {
  const old = { id: 'a', name: 'X', segments: 6, filled: 2 }
  const parse = (extra: object) => clocksStateSchema.safeParse({ clocks: [{ ...old, ...extra }] })

  it('loads a clock saved without tone or note, keeping its data', () => {
    expect(parse({}).data?.clocks).toEqual([{ ...old, tone: 'neutral', note: '' }])
  })

  it('keeps tone and note through an export and import round trip', () => {
    const state = parse({ tone: 'threat', note: 'Raid' }).data!
    expect(clocksStateSchema.parse(JSON.parse(JSON.stringify(state)))).toEqual(state)
    expect(state.clocks[0]).toMatchObject({ tone: 'threat', note: 'Raid' })
  })

  it('rejects an unknown tone', () => {
    expect(parse({ tone: 'doom' }).success).toBe(false)
  })

  it('truncates an over-long note instead of rejecting the state', () => {
    expect(parse({ note: 'a'.repeat(200) }).data?.clocks[0]?.note).toBe('a'.repeat(120))
  })
})

describe('ClocksBoard guide hints and transitions', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('always shows a hint under each main section', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    expect(wrapper.findAll('[data-testid="guide-hint"]')).toHaveLength(1)
    await wrapper.get('[data-testid="add-6"]').trigger('click')
    expect(wrapper.findAll('[data-testid="guide-hint"]')).toHaveLength(2)
  })

  it('applies motion-safe transitions on segments, card and completion badge', async () => {
    const wrapper = await mountSuspended(ClocksBoard)
    await wrapper.get('[data-testid="add-4"]').trigger('click')
    const card = wrapper.get('[data-testid="clock"]')
    expect(card.classes()).toContain('motion-safe:transition-[border-color,box-shadow,background-color]')
    expect(card.classes()).not.toContain('clock-complete')
    expect(card.get('[data-testid="segment"]').classes()).toContain('motion-safe:transition-[fill,opacity,stroke]')

    for (let i = 0; i < 4; i++) await card.get('[data-testid="plus"]').trigger('click')
    expect(card.classes()).toContain('clock-complete')
    const badge = card.get('[data-testid="completed"]')
    expect(badge.classes()).toContain('motion-safe:transition-[opacity,transform]')
  })
})
