import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

// Iconos: siempre con <AppIcon>. Solo estos archivos pueden tener un <svg> propio:
// AppIcon (la marca de GitHub), BrandMark (el logo) y el dibujo del reloj
// (visualización de datos, no un icono).
const ALLOWED = new Set(['components/AppIcon.vue', 'components/BrandMark.vue', 'components/clocks/ClocksClock.vue'])

const appDir = new URL('../app', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(path)
    return entry.name.endsWith('.vue') ? [path] : []
  })
}

describe('sin SVG escrito a mano', () => {
  it('ningún .vue de app/ tiene <svg salvo los permitidos', () => {
    const offenders = vueFiles(decodeURIComponent(appDir))
      .map(path => relative(decodeURIComponent(appDir), path).split(sep).join('/'))
      .filter(file => !ALLOWED.has(file))
      .filter(file => /<svg\b/.test(readFileSync(join(decodeURIComponent(appDir), file), 'utf8')))
    expect(offenders, 'Usa <AppIcon name="..."> en lugar de un <svg> inline').toEqual([])
  })

  it('los archivos permitidos existen (si se renombran, hay que actualizar la lista)', () => {
    const files = new Set(vueFiles(decodeURIComponent(appDir)).map(path => relative(decodeURIComponent(appDir), path).split(sep).join('/')))
    for (const file of ALLOWED) expect(files.has(file), file).toBe(true)
  })
})
