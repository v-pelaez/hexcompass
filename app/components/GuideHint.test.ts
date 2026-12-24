import { mountSuspended } from '@nuxt/test-utils/runtime'
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import GuideHint from './GuideHint.vue'

enableAutoUnmount(afterEach)

describe('GuideHint', () => {
  it('renders its slot text unconditionally without an info icon', async () => {
    const wrapper = await mountSuspended(GuideHint, { slots: { default: 'Enter each group.' } })
    const hint = wrapper.get('[data-testid="guide-hint"]')
    expect(hint.text()).toBe('Enter each group.')
    expect(hint.find('svg').exists()).toBe(false)
  })
})
