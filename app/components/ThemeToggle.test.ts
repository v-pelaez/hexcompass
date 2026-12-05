import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ThemeToggle from './ThemeToggle.vue'

describe('ThemeToggle', () => {
  it('cycles System, Light and Dark', async () => {
    const colorMode = useColorMode()
    colorMode.preference = 'system'
    const wrapper = await mountSuspended(ThemeToggle)
    await nextTick()
    const button = () => wrapper.get('[data-testid="theme-toggle"]')

    expect(button().attributes('data-theme')).toBe('system')
    await button().trigger('click')
    expect(colorMode.preference).toBe('light')
    expect(button().attributes('data-theme')).toBe('light')
    await button().trigger('click')
    expect(colorMode.preference).toBe('dark')
    await button().trigger('click')
    expect(colorMode.preference).toBe('system')
  })

  it('nextTheme goes back to the start of the cycle', () => {
    expect(nextTheme('dark')).toBe('system')
    expect(nextTheme('unknown')).toBe('system')
  })
})
