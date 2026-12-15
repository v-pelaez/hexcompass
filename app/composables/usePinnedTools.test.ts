import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { plannedTools } from '~/utils/plannedTools'
import { MAX_PINNED_TOOLS, isPinned, movePin, sanitizePinned, togglePin, usePinnedTools } from './usePinnedTools'

const KEY = 'pinned-tools'
const NINE = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']

function envelope(pinned: unknown, version = 1): string {
  return JSON.stringify({ version, data: { pinned } })
}

const wrappers: { unmount: () => void }[] = []

// Mounts a component that uses the store
async function mountStore() {
  let store!: ReturnType<typeof usePinnedTools>
  let beforeMount: readonly string[] = []
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      store = usePinnedTools()
      beforeMount = [...store.pinned.value]
      return () => h('div')
    },
  }))
  wrappers.push(wrapper)
  return { store, wrapper, beforeMount }
}

// What another tab would cause
function changeInOtherTab(value: string, key: string | null = KEY) {
  window.localStorage.setItem(KEY, value)
  window.dispatchEvent(new StorageEvent('storage', { key }))
}

describe('pin operations', () => {
  it('togglePin adds at the end and removes', () => {
    expect(togglePin(['a'], 'b')).toEqual(['a', 'b'])
    expect(togglePin(['a', 'b'], 'a')).toEqual(['b'])
  })

  it(`togglePin never goes over ${MAX_PINNED_TOOLS}`, () => {
    expect(togglePin(NINE, 'j')).toEqual(NINE)
    expect(togglePin(NINE, 'a')).toHaveLength(8)
  })

  it('movePin returns a new array and clamps the indexes', () => {
    const list = ['a', 'b', 'c']
    expect(movePin(list, 0, 2)).toEqual(['b', 'c', 'a'])
    expect(movePin(list, 2, -5)).toEqual(['c', 'a', 'b'])
    expect(movePin(list, -1, 99)).toEqual(['b', 'c', 'a'])
    expect(movePin(list, 99, 99)).toEqual(list)
    expect(movePin(list, 1, 1)).not.toBe(list)
    expect(movePin([], 0, 1)).toEqual([])
    expect(list).toEqual(['a', 'b', 'c'])
  })

  it('isPinned', () => {
    expect(isPinned(['a'], 'a')).toBe(true)
    expect(isPinned(['a'], 'b')).toBe(false)
  })

  it('sanitizePinned drops unknown ids and duplicates, within the limit', () => {
    expect(sanitizePinned(['prices', 'nope', 'diceRoller', 'prices'])).toEqual(['prices', 'diceRoller'])
    const all = plannedTools.map(item => item.id)
    expect(sanitizePinned([...all, ...all]).length).toBeLessThanOrEqual(MAX_PINNED_TOOLS)
  })
})

describe('usePinnedTools', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['pinned-tools', 'pinned-tools-stored'])
  })
  afterEach(() => {
    wrappers.splice(0).forEach(wrapper => wrapper.unmount())
    vi.restoreAllMocks()
  })

  it('is empty until mounted, then loads the stored pins', async () => {
    window.localStorage.setItem(KEY, envelope(['prices', 'diceRoller']))
    const { store, beforeMount } = await mountStore()
    expect(beforeMount).toEqual([])
    expect(store.pinned.value).toEqual(['prices', 'diceRoller'])
    expect(store.isPinned('prices')).toBe(true)
  })

  it('drops unknown ids on read', async () => {
    window.localStorage.setItem(KEY, envelope(['nope', 'prices', 'prices']))
    expect((await mountStore()).store.pinned.value).toEqual(['prices'])
  })

  it.each([
    ['invalid JSON', 'nope{'],
    ['a wrong version', envelope(['prices'], 2)],
    ['too many ids', envelope([...NINE, 'j'])],
    ['a wrong shape', envelope('prices')],
  ])('falls back to an empty list with %s', async (_, value) => {
    window.localStorage.setItem(KEY, value)
    expect((await mountStore()).store.pinned.value).toEqual([])
  })

  it('keeps working in memory without storage', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied') })
    const { store } = await mountStore()
    expect(store.pinned.value).toEqual([])
    store.toggle('prices')
    store.toggle('diceRoller')
    expect(store.pinned.value).toEqual(['prices', 'diceRoller'])
  })

  it('stores the versioned envelope after toggle and move, shared between components', async () => {
    const first = (await mountStore()).store
    const second = (await mountStore()).store
    first.toggle('prices')
    expect(window.localStorage.getItem(KEY)).toBe(envelope(['prices']))
    expect(second.pinned.value).toEqual(['prices'])
    second.toggle('diceRoller')
    second.move(1, 0)
    expect(window.localStorage.getItem(KEY)).toBe(envelope(['diceRoller', 'prices']))
    expect(first.pinned.value).toEqual(['diceRoller', 'prices'])
  })

  it('keeps the existing order, then persists a move and an unpin across a reload', async () => {
    window.localStorage.setItem(KEY, envelope(['prices', 'diceRoller', 'pointBuy']))
    const first = (await mountStore()).store
    expect(first.pinned.value).toEqual(['prices', 'diceRoller', 'pointBuy'])
    first.move(2, 1)
    first.toggle('prices')
    expect(window.localStorage.getItem(KEY)).toBe(envelope(['pointBuy', 'diceRoller']))
    wrappers.splice(0).forEach(wrapper => wrapper.unmount())
    clearNuxtState(['pinned-tools', 'pinned-tools-stored'])
    const reloaded = (await mountStore()).store
    expect(reloaded.pinned.value).toEqual(['pointBuy', 'diceRoller'])
  })

  it('stays in sync with other tabs while any component is mounted', async () => {
    const first = await mountStore()
    const second = await mountStore()
    first.wrapper.unmount()
    wrappers.splice(wrappers.indexOf(first.wrapper), 1)
    changeInOtherTab(envelope(['prices']))
    expect(second.store.pinned.value).toEqual(['prices'])
    changeInOtherTab(envelope(['diceRoller']), 'other-key')
    expect(second.store.pinned.value).toEqual(['prices'])
  })

  it('stops listening when nobody uses it and catches up on the next mount', async () => {
    const { store, wrapper } = await mountStore()
    wrapper.unmount()
    wrappers.length = 0
    changeInOtherTab(envelope(['prices']))
    expect(store.pinned.value).toEqual([])
    expect((await mountStore()).store.pinned.value).toEqual(['prices'])
  })
})
