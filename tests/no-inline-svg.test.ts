import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

// Icons: always through <AppIcon>. Only these files may have their own <svg>:
// AppIcon (the GitHub mark), BrandMark (the logo), and the clock and die
// drawings (data visualization, not icons).
const ALLOWED = new Set(['components/AppIcon.vue', 'components/BrandMark.vue', 'components/clocks/ClocksClock.vue', 'components/dice/DieSilhouette.vue'])

const appDir = new URL('../app', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(path)
    return entry.name.endsWith('.vue') ? [path] : []
  })
}

describe('no hand-written SVG', () => {
  it('no .vue file in app/ has <svg except the allowed ones', () => {
    const offenders = vueFiles(decodeURIComponent(appDir))
      .map(path => relative(decodeURIComponent(appDir), path).split(sep).join('/'))
      .filter(file => !ALLOWED.has(file))
      .filter(file => /<svg\b/.test(readFileSync(join(decodeURIComponent(appDir), file), 'utf8')))
    expect(offenders, 'Use <AppIcon name="..."> instead of an inline <svg>').toEqual([])
  })

  it('the allowed files exist (if renamed, the list must be updated)', () => {
    const files = new Set(vueFiles(decodeURIComponent(appDir)).map(path => relative(decodeURIComponent(appDir), path).split(sep).join('/')))
    for (const file of ALLOWED) expect(files.has(file), file).toBe(true)
  })
})
