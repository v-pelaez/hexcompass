import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { useToolState } from './useToolState'

const schema = z.object({ count: z.number() })
const options = { defaults: () => ({ count: 0 }), schema, label: 'counters' }
const KEY = 'tool-state:demo:dnd5e-2024'

function file(content: string): Blob {
  return new Blob([content], { type: 'application/json' })
}

describe('useToolState', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('persists { version, data } and restores it', async () => {
    const state = useToolState('demo', 'dnd5e-2024', options)
    state.data.value.count = 5
    await nextTick()
    expect(JSON.parse(window.localStorage.getItem(KEY) as string)).toEqual({ version: 1, data: { count: 5 } })
    expect(useToolState('demo', 'dnd5e-2024', options).data.value).toEqual({ count: 5 })
  })

  it('imports a valid file and saves it', async () => {
    const state = useToolState('demo', 'dnd5e-2024', options)
    expect(await state.importJson(file('{"version":1,"data":{"count":9}}'))).toEqual({ ok: true })
    expect(state.data.value).toEqual({ count: 9 })
    expect(JSON.parse(window.localStorage.getItem(KEY) as string).data).toEqual({ count: 9 })
  })

  it('an invalid import returns a localized error and leaves the state untouched', async () => {
    const state = useToolState('demo', 'dnd5e-2024', options)
    state.data.value.count = 3
    await nextTick()
    const before = window.localStorage.getItem(KEY)
    for (const bad of ['not json', '{"version":2,"data":{"count":1}}', '{"version":1,"data":{"count":"x"}}']) {
      const result = await state.importJson(file(bad))
      expect(result).toEqual({ ok: false, error: expect.stringContaining('counters') })
    }
    expect(state.data.value).toEqual({ count: 3 })
    expect(window.localStorage.getItem(KEY)).toBe(before)
    expect(state.importError.value).toContain('unchanged')
  })

  it('reset restores the default values', async () => {
    const state = useToolState('demo', 'dnd5e-2024', options)
    state.data.value.count = 4
    state.reset()
    await nextTick()
    expect(state.data.value).toEqual({ count: 0 })
    expect(JSON.parse(window.localStorage.getItem(KEY) as string).data).toEqual({ count: 0 })
  })

  it('works when localStorage throws', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied') })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('denied') })
    const state = useToolState('demo', undefined, options)
    state.data.value.count = 2
    await nextTick()
    expect(await state.importJson(file('{"version":1,"data":{"count":7}}'))).toEqual({ ok: true })
    state.reset()
    expect(state.data.value).toEqual({ count: 0 })
  })

  it('exportJson downloads a file', () => {
    const createObjectURL = vi.fn(() => 'blob:x')
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    useToolState('demo', 'dnd5e-2024', options).exportJson()
    expect(createObjectURL).toHaveBeenCalled()
    expect(click).toHaveBeenCalled()
  })
})
