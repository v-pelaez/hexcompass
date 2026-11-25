import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ThemeToggle from './ThemeToggle.vue'

describe('ThemeToggle', () => {
  it('cicla Sistema, Claro y Oscuro', async () => {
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

  it('nextTheme vuelve al inicio del ciclo', () => {
    expect(nextTheme('dark')).toBe('system')
    expect(nextTheme('desconocido')).toBe('system')
  })
})
