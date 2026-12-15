import { mountSuspended } from '@nuxt/test-utils/runtime'
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { parseGuide, useGuide } from './useGuide'

const KEY = 'guide'
const saved = (enabled: boolean) => JSON.stringify({ version: 1, data: { enabled } })

enableAutoUnmount(afterEach)

async function mountGuide() {
  let guide!: ReturnType<typeof useGuide>
  let beforeMount = false
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      guide = useGuide()
      beforeMount = guide.active.value
      return () => h('div')
    },
  }))
  return { guide, wrapper, beforeMount }
}

describe('parseGuide', () => {
  it('is on when nothing valid is stored', () => {
    expect(parseGuide(null)).toBe(true)
    expect(parseGuide('not json')).toBe(true)
    expect(parseGuide(JSON.stringify({ version: 2, data: { enabled: false } }))).toBe(true)
    expect(parseGuide(JSON.stringify({ version: 1, data: { enabled: 'no' } }))).toBe(true)
  })

  it('reads a saved choice', () => {
    expect(parseGuide(saved(false))).toBe(false)
    expect(parseGuide(saved(true))).toBe(true)
  })
})

describe('useGuide', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['guide-enabled', 'guide-ready'])
  })

  it('is on by default on a first visit, once read', async () => {
    const { guide, beforeMount } = await mountGuide()
    expect(beforeMount).toBe(false)
    expect(guide.active.value).toBe(true)
  })

  it('stays off before it is read, so no hints flash for a visitor who turned it off', async () => {
    window.localStorage.setItem(KEY, saved(false))
    const { guide, beforeMount } = await mountGuide()
    expect(beforeMount).toBe(false)
    expect(guide.active.value).toBe(false)
  })

  it('saves the choice and keeps it on the next visit', async () => {
    const first = await mountGuide()
    first.guide.toggle()
    expect(first.guide.active.value).toBe(false)
    expect(window.localStorage.getItem(KEY)).toBe(saved(false))
    first.wrapper.unmount()
    clearNuxtState(['guide-enabled', 'guide-ready'])
    const second = await mountGuide()
    expect(second.guide.active.value).toBe(false)
    second.guide.toggle()
    expect(window.localStorage.getItem(KEY)).toBe(saved(true))
  })

  it('follows a change made in another tab', async () => {
    const { guide } = await mountGuide()
    window.localStorage.setItem(KEY, saved(false))
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }))
    expect(guide.active.value).toBe(false)
  })
})
