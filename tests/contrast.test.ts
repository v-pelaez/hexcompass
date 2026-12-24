import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('../app/assets/css/main.css', import.meta.url), 'utf8')

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`Block ${selector} not found`)
  const body = css.slice(start, css.indexOf('}', start))
  const out: Record<string, string> = {}
  for (const m of body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,6})\s*;/g)) out[m[1]!] = m[2]!
  return out
}

function luminance(hex: string): number {
  let h = hex.slice(1)
  if (h.length === 3) h = [...h].map(c => c + c).join('')
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

describe.each([[':root', 'light'], ['.dark', 'dark']])('%s (%s theme) contrast', (selector) => {
  const t = tokens(selector)
  const pairs: [string, string][] = []
  for (const fg of ['fg', 'muted', 'accent-ink', 'danger', 'band-1', 'band-2', 'band-3', 'band-4']) {
    for (const bg of ['sunken', 'bg', 'panel', 'raised']) pairs.push([fg, bg])
  }
  pairs.push(['on-accent', 'accent'])

  it.each(pairs)('%s on %s is at least 4.5:1', (fg, bg) => {
    expect(t[fg], `token ${fg}`).toBeDefined()
    expect(t[bg], `token ${bg}`).toBeDefined()
    expect(contrast(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(4.5)
  })

  it('distinguishes panel from raised surface', () => {
    expect(t.panel, 'token panel').toBeDefined()
    expect(t.raised, 'token raised').toBeDefined()
    expect(t.panel!.toLowerCase()).not.toBe(t.raised!.toLowerCase())
  })
})
