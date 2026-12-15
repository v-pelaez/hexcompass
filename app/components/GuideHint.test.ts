import { mountSuspended } from '@nuxt/test-utils/runtime'
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import GuideHint from './GuideHint.vue'

enableAutoUnmount(afterEach)

const mount = async () => {
  const wrapper = await mountSuspended(GuideHint, { slots: { default: 'Enter each group.' } })
  await nextTick()
  return wrapper
}

describe('GuideHint', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['guide-enabled', 'guide-ready'])
  })

  it('shows its text when the guide is on', async () => {
    const wrapper = await mount()
    expect(wrapper.get('[data-testid="guide-hint"]').text()).toBe('Enter each group.')
  })

  it('renders nothing when the guide is off', async () => {
    window.localStorage.setItem('guide', JSON.stringify({ version: 1, data: { enabled: false } }))
    const wrapper = await mount()
    expect(wrapper.find('[data-testid="guide-hint"]').exists()).toBe(false)
    expect(wrapper.text()).toBe('')
  })
})
