export type ThemePreference = 'system' | 'light' | 'dark'

// Cycle order of the theme selector
export const THEME_CYCLE: readonly ThemePreference[] = ['system', 'light', 'dark']

export function nextTheme(current: string): ThemePreference {
  const index = THEME_CYCLE.indexOf(current as ThemePreference)
  return THEME_CYCLE[(index + 1) % THEME_CYCLE.length] ?? 'system'
}
