import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { parseNotation, rollWithValues } from '~~/core/dice'
import { LOAD_TIMEOUT_MS, MAX_ENGINES, resetDiceBox, ROLL_TIMEOUT_MS } from './diceBoxEngine'
import DiceRoller from './DiceRoller.vue'

describe('DiceRoller', () => {
  beforeEach(() => window.localStorage.clear())

  it('shows an inline error for invalid notation', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    await wrapper.get('[data-testid="notation"]').setValue('2d')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('[data-testid="error"]').text()).not.toBe('')
    expect(wrapper.get('[data-testid="notation"]').attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('[data-testid="history-list"]').exists()).toBe(false)
  })

  it('rolls, saves to a history of at most 20 and persists', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    await wrapper.get('[data-testid="notation"]').setValue('2d6+1')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('[data-testid="total"]').text()).toMatch(/^\d+$/)
    for (let i = 0; i < 25; i++) await wrapper.get('form').trigger('submit')
    expect(wrapper.findAll('[data-testid="history-list"] li')).toHaveLength(20)
    const stored = JSON.parse(window.localStorage.getItem('tool-state:diceRoller')!)
    expect(stored.data.history).toHaveLength(20)
  })

  const formula = (wrapper: Awaited<ReturnType<typeof mountSuspended>>) => (wrapper.get('[data-testid="notation"]').element as HTMLInputElement).value

  it('quick dice add to the formula without rolling', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    const press = (testid: string) => wrapper.get(`[data-testid="${testid}"]`).trigger('click')
    await press('quick-d6')
    await press('quick-d6')
    expect(formula(wrapper)).toBe('2d6')
    await press('quick-d8')
    expect(formula(wrapper)).toBe('2d6+1d8')
    expect(wrapper.get('[data-testid="formula-status"]').text()).toBe('Formula: 2d6+1d8')
    expect(wrapper.find('[data-testid="history-list"]').exists()).toBe(false)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.findAll('[data-testid="die"]')).toHaveLength(3)
  })

  it('advantage and disadvantage fill the formula, and clear empties it', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    await wrapper.get('[data-testid="disadvantage"]').trigger('click')
    expect(formula(wrapper)).toBe('2d20kl1')
    await wrapper.get('[data-testid="advantage"]').trigger('click')
    expect(formula(wrapper)).toBe('2d20kh1')
    expect(wrapper.find('[data-testid="history-list"]').exists()).toBe(false)
    await wrapper.get('[data-testid="clear"]').trigger('click')
    expect(formula(wrapper)).toBe('')
  })

  it('keeps an invalid formula and says what is wrong with it', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    await wrapper.get('[data-testid="notation"]').setValue('2x')
    await wrapper.get('[data-testid="quick-d6"]').trigger('click')
    expect(formula(wrapper)).toBe('2x')
    expect(wrapper.find('[data-testid="error"]').exists()).toBe(true)
    await wrapper.get('[data-testid="clear"]').trigger('click')
    expect(wrapper.find('[data-testid="error"]').exists()).toBe(false)
  })

  it('stops at the most dice one roll can take', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    await wrapper.get('[data-testid="notation"]').setValue('100d6')
    await wrapper.get('[data-testid="quick-d6"]').trigger('click')
    expect(formula(wrapper)).toBe('100d6')
    expect(wrapper.get('[data-testid="error"]').text()).toContain('already has 100 dice')
  })

  it('draws each quick die with a decorative icon of its shape', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    const shapes = { 4: 'polygon', 6: 'rect', 8: 'polygon', 10: 'polygon', 12: 'polygon', 20: 'polygon', 100: 'circle' }
    for (const [sides, shape] of Object.entries(shapes)) {
      const button = wrapper.get(`[data-testid="quick-d${sides}"]`)
      expect(button.text()).toBe(`d${sides}`)
      expect(button.get('svg').attributes('aria-hidden')).toBe('true')
      expect(button.find(shape).exists()).toBe(true)
    }
  })

  it('shortens advantage and disadvantage but keeps their full name', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    for (const [testid, short, full] of [['advantage', 'Adv', 'Advantage'], ['disadvantage', 'Dis', 'Disadvantage']] as const) {
      const button = wrapper.get(`[data-testid="${testid}"]`)
      expect(button.text()).toBe(short)
      expect(button.attributes('aria-label')).toBe(full)
      expect(button.attributes('title')).toBe(full)
    }
  })

  const press = (wrapper: Awaited<ReturnType<typeof mountSuspended>>, testid: string) => wrapper.get(`[data-testid="${testid}"]`).trigger('click')

  it.each([
    [false, true],
    [true, false],
  ])('shows each quick press (reduced motion: %s, pops: %s)', async (reduced, pops) => {
    const media = vi.spyOn(window, 'matchMedia').mockImplementation(query => ({
      matches: reduced && query.includes('reduce'),
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as MediaQueryList))
    const wrapper = await mountSuspended(DiceRoller)
    const field = wrapper.get('[data-testid="notation"]')
    expect(field.classes()).not.toContain('formula-flash')
    for (const testid of ['quick-d6', 'quick-d6', 'advantage']) {
      await press(wrapper, testid)
      expect(field.classes()).toContain('formula-flash')
      expect(wrapper.get(`[data-testid="${testid}"]`).classes().includes('quick-pop')).toBe(pops)
    }
    expect(formula(wrapper)).toBe('2d20kh1')
    expect(wrapper.find('[data-testid="history-list"]').exists()).toBe(false)
    media.mockRestore()
  })

  it('advantage rolls 2d20 and marks one dropped die', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    await wrapper.get('[data-testid="advantage"]').trigger('click')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.findAll('[data-testid="die"]')).toHaveLength(2)
    expect(wrapper.findAll('[data-testid="die"][data-state="dropped"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="die"] .sr-only').text()).toMatch(/^d20: \d+/)
  })

  it('shows How it works collapsed by default and remembers when it is expanded or collapsed again', async () => {
    const toggle = async (wrapper: Awaited<ReturnType<typeof mountSuspended>>, open: boolean) => {
      const guide = wrapper.get('[data-testid="how-it-works"]')
      ;(guide.element as HTMLDetailsElement).open = open
      await guide.trigger('toggle')
    }
    const isOpen = (wrapper: Awaited<ReturnType<typeof mountSuspended>>) => (wrapper.get('[data-testid="how-it-works"]').element as HTMLDetailsElement).open

    const first = await mountSuspended(DiceRoller)
    expect(isOpen(first)).toBe(false)
    await toggle(first, true)
    expect(window.localStorage.getItem('how-it-works:diceRoller')).toBe('open')
    const second = await mountSuspended(DiceRoller)
    expect(isOpen(second)).toBe(true)
    await toggle(second, false)
    expect(isOpen(await mountSuspended(DiceRoller))).toBe(false)
  })

  it('fills the notation and rolls it when an example is clicked', async () => {
    const wrapper = await mountSuspended(DiceRoller)
    const examples = wrapper.findAll('[data-testid="example"]')
    expect(examples.map(example => example.text())).toEqual(['2d6+3', '4d6kh3', '2d20kh1', '2d20kl1', 'd%'])
    for (const example of examples) {
      await example.trigger('click')
      expect((wrapper.get('[data-testid="notation"]').element as HTMLInputElement).value).toBe(example.text())
      expect(wrapper.find('[data-testid="error"]').exists()).toBe(false)
    }
    expect(wrapper.findAll('[data-testid="history-list"] li')).toHaveLength(examples.length)
  })

  it('re-creates the result on an identical roll, inside the same live region', async () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const wrapper = await mountSuspended(DiceRoller)
    await wrapper.get('[data-testid="quick-d20"]').trigger('click')
    const form = wrapper.get('form')
    await form.trigger('submit')
    const region = wrapper.get('[data-testid="result-card"]').element
    const first = wrapper.get('[data-testid="die"]').element
    const total = wrapper.get('[data-testid="total"]').text()
    await form.trigger('submit')
    expect(wrapper.get('[data-testid="total"]').text()).toBe(total)
    expect(wrapper.get('[data-testid="die"]').element).not.toBe(first)
    expect(wrapper.get('[data-testid="result-card"]').element).toBe(region)
    random.mockRestore()
  })
})

// Faces the mocked dice show, in notation order
const box = vi.hoisted(() => ({
  imported: false,
  faces: [] as number[],
  assetPath: '',
  settle: undefined as (() => void) | undefined,
  hold: false,
  // How many engines were created, and how their start goes
  created: 0,
  failInit: false,
  holdInit: false,
  finishInit: undefined as (() => void) | undefined,
}))

vi.mock('@3d-dice/dice-box', () => {
  box.imported = true
  return {
    default: class {
      themesLoadedData = { default: {} }
      constructor(options: { assetPath: string }) {
        box.assetPath = options.assetPath
        box.created++
      }

      init = async () => {
        if (box.failInit) throw new Error('init failed')
        if (box.holdInit) await new Promise<void>(resolve => box.finishInit = resolve)
        return this
      }

      clear = () => this
      roll(groups: { qty: number, sides: number }[]) {
        let next = 0
        const results = groups.flatMap((group, groupId) => Array.from({ length: group.qty }, () => ({
          groupId, rollId: next, sides: group.sides, value: box.faces[next++]!,
        })))
        // Out of order on purpose: the tray has to sort them back
        results.reverse()
        return new Promise((resolve) => {
          box.settle = () => resolve(results)
          if (!box.hold) box.settle()
        })
      }
    },
  }
})

describe('DiceRoller 3D dice', () => {
  let reducedMotion = false

  beforeEach(() => {
    window.localStorage.clear()
    resetDiceBox()
    Object.assign(box, { faces: [], settle: undefined, hold: false, created: 0, failInit: false, holdInit: false, finishInit: undefined })
    reducedMotion = false
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ getExtension: () => null } as never)
    vi.spyOn(window, 'matchMedia').mockImplementation(query => ({
      matches: reducedMotion && query.includes('reduce'),
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as MediaQueryList))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  async function mount() {
    const wrapper = await mountSuspended(DiceRoller, { attachTo: document.body })
    await flushPromises()
    return wrapper
  }
  type Wrapper = Awaited<ReturnType<typeof mount>>

  async function rollNotation(wrapper: Wrapper, notation: string) {
    await wrapper.get('[data-testid="notation"]').setValue(notation)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
  }

  const toggle = async (wrapper: Wrapper) => {
    await wrapper.get('[data-testid="switch-3d"]').trigger('click')
    await flushPromises()
  }
  const history = (): { total: number }[] => JSON.parse(window.localStorage.getItem('tool-state:diceRoller') ?? '{"data":{"history":[]}}').data.history

  // First on purpose: afterwards the mocked module has been imported
  it('never imports dice-box while the switch is off', async () => {
    const wrapper = await mount()
    expect(wrapper.get('[data-testid="switch-3d"]').attributes('aria-checked')).toBe('false')
    await rollNotation(wrapper, '2d20kh1+1d8')
    expect(wrapper.find('[data-testid="tray-3d"]').exists()).toBe(false)
    expect(history()).toHaveLength(1)
    expect(box.imported).toBe(false)
    wrapper.unmount()
  })

  const comesBefore = (first: Element, second: Element) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)

  it('has the switch in the formula row without a tray, and in the tray header with one', async () => {
    const wrapper = await mount()
    const inRow = () => wrapper.find('[data-testid="formula-row"] [data-testid="switch-3d"]').exists()
    const inTray = () => wrapper.find('[data-testid="tray-3d"] [data-testid="switch-3d"]').exists()
    const described = () => document.getElementById(wrapper.get('[data-testid="switch-3d"]').attributes('aria-describedby')!)!.textContent
    expect([inRow(), inTray()]).toEqual([true, false])
    expect(described()).toContain('Off by default')
    ;(wrapper.get('[data-testid="switch-3d"]').element as HTMLButtonElement).focus()
    await toggle(wrapper)
    expect([inRow(), inTray()]).toEqual([false, true])
    expect(described()).toContain('3D tray')
    // Keyboard users stay on the switch although it moved
    expect(document.activeElement).toBe(wrapper.get('[data-testid="switch-3d"]').element)
    expect(wrapper.findAll('[data-testid="switch-3d"]')).toHaveLength(1)
    await toggle(wrapper)
    expect([inRow(), inTray()]).toEqual([true, false])
    expect(document.activeElement).toBe(wrapper.get('[data-testid="switch-3d"]').element)
    wrapper.unmount()
  })

  it('keeps the switch in the formula row when this device cannot show the tray', async () => {
    reducedMotion = true
    const wrapper = await mount()
    await toggle(wrapper)
    expect(wrapper.get('[data-testid="formula-row"] [data-testid="switch-3d"]').attributes('aria-checked')).toBe('true')
    wrapper.unmount()
  })

  it('puts the tray in the stage slot above the controls, and renders no stage without it', async () => {
    const off = await mount()
    expect(off.find('[data-testid="stage"]').exists()).toBe(false)
    off.unmount()
    window.localStorage.setItem('dice-3d-enabled', 'true')
    const on = await mount()
    const stage = on.get('[data-testid="stage"]')
    expect(stage.find('[data-testid="tray-3d"]').exists()).toBe(true)
    const order = ['tray-3d', 'notation', 'roll', 'quick-d4', 'how-it-works'].map(id => on.get(`[data-testid="${id}"]`).element)
    for (let i = 1; i < order.length; i++) expect(comesBefore(order[i - 1]!, order[i]!)).toBe(true)
    on.unmount()
  })

  it('shows the history in the history slot, after the result', async () => {
    const wrapper = await mount()
    await rollNotation(wrapper, '1d6')
    const history = wrapper.get('[data-testid="history"]')
    expect(history.find('[data-testid="history-list"] li').exists()).toBe(true)
    expect(wrapper.get('[data-testid="result"]').element.compareDocumentPosition(history.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    wrapper.unmount()
  })

  it('persists the switch and loads dice-box from the site itself', async () => {
    const first = await mount()
    await toggle(first)
    expect(window.localStorage.getItem('dice-3d-enabled')).toBe('true')
    await vi.waitFor(() => expect(box.assetPath).toBe(`${useRuntimeConfig().app.baseURL}dice-box/`))
    expect(box.imported).toBe(true)
    first.unmount()
    const second = await mount()
    expect(second.get('[data-testid="switch-3d"]').attributes('aria-checked')).toBe('true')
    expect(second.find('[data-testid="tray-3d"]').exists()).toBe(true)
    second.unmount()
  })

  it('uses the faces of the 3D dice for the result and the history', async () => {
    box.faces = [4, 17, 6]
    const wrapper = await mount()
    await toggle(wrapper)
    await rollNotation(wrapper, '2d20kh1+1d8+2')
    const parsed = parseNotation('2d20kh1+1d8+2')
    if (!parsed.ok) throw new Error('invalid notation')
    await vi.waitFor(() => expect(history()).toHaveLength(1))
    expect(history()[0]).toEqual({ notation: '2d20kh1+1d8+2', ...rollWithValues(parsed.notation, box.faces) })
    expect(wrapper.get('[data-testid="total"]').text()).toBe('25')
    expect(wrapper.findAll('[data-testid="die"] .sr-only').map(die => die.text().match(/: (\d+)/)![1])).toEqual(['4', '17', '6'])
    expect(wrapper.find('[data-testid="fallback-note"]').exists()).toBe(false)
    wrapper.unmount()
  })

  // dice-box gives tens + units with the "0" face worth 10
  it.each([[10, 100], [40, 30], [100, 90], [57, 57]])('reads a percentile %i as %i', async (reported, shown) => {
    box.faces = [reported]
    const wrapper = await mount()
    await toggle(wrapper)
    await rollNotation(wrapper, 'd%')
    await vi.waitFor(() => expect(history()).toHaveLength(1))
    expect(history()[0]!.total).toBe(shown)
    wrapper.unmount()
  })

  it.each([
    ['1d7', false, 'only come with'],
    ['21d6', false, 'up to 20 dice'],
    ['1d20', true, 'reduced motion'],
  ] as const)('rolls %s in 2D with a note (reduced motion: %s)', async (notation, reduced, text) => {
    reducedMotion = reduced
    const wrapper = await mount()
    await toggle(wrapper)
    await rollNotation(wrapper, notation)
    expect(wrapper.get('[data-testid="fallback-note"]').text()).toContain(text)
    expect(history()).toHaveLength(1)
    wrapper.unmount()
  })

  it('rolls in 2D with a note without WebGL', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const wrapper = await mount()
    await toggle(wrapper)
    await rollNotation(wrapper, '1d20')
    expect(wrapper.get('[data-testid="fallback-note"]').text()).toContain('could not be started')
    expect(wrapper.find('[data-testid="tray-3d"]').exists()).toBe(false)
    expect(history()).toHaveLength(1)
    wrapper.unmount()
  })

  // Waits until the mocked dice are in the air
  async function rollHeld(wrapper: Wrapper) {
    box.hold = true
    box.faces = [3]
    await toggle(wrapper)
    await rollNotation(wrapper, '1d6')
    await vi.waitFor(() => expect(box.settle).toBeDefined())
  }

  it('takes one roll at a time and rolls in 2D if the dice never settle', async () => {
    const wrapper = await mount()
    await toggle(wrapper)
    await vi.waitFor(() => expect(box.assetPath).not.toBe(''))
    await toggle(wrapper)
    vi.useFakeTimers()
    box.hold = true
    box.faces = [3]
    await toggle(wrapper)
    await rollNotation(wrapper, '1d6')
    expect(wrapper.get('[data-testid="roll"]').attributes('disabled')).toBeDefined()
    await wrapper.get('form').trigger('submit')
    expect(history()).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(ROLL_TIMEOUT_MS)
    await flushPromises()
    expect(wrapper.get('[data-testid="fallback-note"]').text()).toContain('did not settle')
    expect(history()).toHaveLength(1)
    // The late result of the abandoned roll changes nothing
    box.settle!()
    await flushPromises()
    expect(history()).toHaveLength(1)
    // The next roll starts a new engine and is back in 3D
    box.hold = false
    box.faces = [5]
    await rollNotation(wrapper, '1d6')
    await vi.advanceTimersByTimeAsync(0)
    expect(history().map(entry => entry.total)[0]).toBe(5)
    expect(wrapper.find('[data-testid="fallback-note"]').exists()).toBe(false)
    expect(document.querySelectorAll('#dice-box-host')).toHaveLength(1)
    wrapper.unmount()
  })

  it('retries on the next roll after the engine fails to start', async () => {
    box.failInit = true
    const wrapper = await mount()
    await toggle(wrapper)
    await rollNotation(wrapper, '1d6')
    await vi.waitFor(() => expect(history()).toHaveLength(1))
    expect(wrapper.get('[data-testid="fallback-note"]').text()).toContain('could not be started')
    box.failInit = false
    box.faces = [5]
    await rollNotation(wrapper, '1d6')
    await vi.waitFor(() => expect(history()).toHaveLength(2))
    expect(history()[0]!.total).toBe(5)
    expect(wrapper.find('[data-testid="fallback-note"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('stops creating engines after a few failed starts', async () => {
    box.failInit = true
    const wrapper = await mount()
    await toggle(wrapper)
    for (let i = 1; i <= MAX_ENGINES + 2; i++) {
      await rollNotation(wrapper, '1d6')
      await vi.waitFor(() => expect(history()).toHaveLength(i))
    }
    expect(box.created).toBe(MAX_ENGINES)
    expect(wrapper.get('[data-testid="fallback-note"]').text()).toContain('could not be started')
    wrapper.unmount()
  })

  it('waits again for a slow start instead of creating a second engine', async () => {
    vi.useFakeTimers()
    box.holdInit = true
    const wrapper = await mount()
    await toggle(wrapper)
    await vi.waitFor(() => expect(box.finishInit).toBeDefined())
    await vi.advanceTimersByTimeAsync(LOAD_TIMEOUT_MS)
    box.faces = [5]
    await rollNotation(wrapper, '1d6')
    // Still waiting, not given up at once
    expect(history()).toHaveLength(0)
    box.finishInit!()
    await vi.waitFor(() => expect(history()).toHaveLength(1))
    expect(history()[0]!.total).toBe(5)
    expect(box.created).toBe(1)
    expect(document.querySelectorAll('#dice-box-host')).toHaveLength(1)
    expect(wrapper.find('[data-testid="fallback-note"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('keeps the engine after a roll is abandoned, past its timeout', async () => {
    const wrapper = await mount()
    await toggle(wrapper)
    await vi.waitFor(() => expect(box.assetPath).not.toBe(''))
    await toggle(wrapper)
    vi.useFakeTimers()
    box.hold = true
    box.faces = [3]
    await toggle(wrapper)
    await rollNotation(wrapper, '1d6')
    await toggle(wrapper)
    await toggle(wrapper)
    await vi.advanceTimersByTimeAsync(ROLL_TIMEOUT_MS)
    expect(document.querySelectorAll('#dice-box-host')).toHaveLength(1)
    wrapper.unmount()
  })

  it('ignores 3D faces that arrive after the switch is turned off', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    const wrapper = await mount()
    await rollHeld(wrapper)
    await toggle(wrapper)
    box.settle!()
    await flushPromises()
    expect(history().map(entry => entry.total)).toEqual([6])
    expect(wrapper.find('[data-testid="fallback-note"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('drops the roll if the roller leaves the page while the dice are rolling', async () => {
    const wrapper = await mount()
    await rollHeld(wrapper)
    wrapper.unmount()
    box.settle!()
    await flushPromises()
    expect(history()).toHaveLength(0)
  })
})

describe('DiceRoller guide hints', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['guide-enabled', 'guide-ready'])
  })

  const hints = async (enabled: boolean) => {
    window.localStorage.setItem('guide', JSON.stringify({ version: 1, data: { enabled } }))
    const wrapper = await mountSuspended(DiceRoller)
    await nextTick()
    return wrapper
  }

  it('shows a hint under each main section when the guide is on', async () => {
    const wrapper = await hints(true)
    expect(wrapper.findAll('[data-testid="guide-hint"]')).toHaveLength(2)
    expect(wrapper.find('[data-testid="quick-section"] [data-testid="guide-hint"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="formula-section"] [data-testid="guide-hint"]').exists()).toBe(true)
  })

  it('shows no hints when the guide is off', async () => {
    const wrapper = await hints(false)
    expect(wrapper.find('[data-testid="guide-hint"]').exists()).toBe(false)
  })
})
