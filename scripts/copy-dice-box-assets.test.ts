import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const script = fileURLToPath(new URL('copy-dice-box-assets.mjs', import.meta.url))

describe('copy-dice-box-assets', () => {
  let work: string
  let packageDir: string
  let destination: string

  const run = () => spawnSync(process.execPath, [script, packageDir, destination], { encoding: 'utf8' })
  const listing = () => readdirSync(destination, { recursive: true, encoding: 'utf8' }).map(path => path.replaceAll('\\', '/')).sort()

  beforeEach(() => {
    work = mkdtempSync(join(tmpdir(), 'dice-box-'))
    packageDir = join(work, 'package')
    destination = join(work, 'public', 'dice-box')
    mkdirSync(join(packageDir, 'dist/assets/ammo'), { recursive: true })
    writeFileSync(join(packageDir, 'dist/assets/ammo/ammo.wasm.wasm'), 'wasm')
    writeFileSync(join(packageDir, 'LICENSE'), 'MIT License')
  })

  afterEach(() => rmSync(work, { recursive: true, force: true }))

  it('gives the same folder on every run, dropping files that are not in the package', () => {
    expect(run().status).toBe(0)
    const first = listing()
    expect(first).toEqual(['LICENSE', 'ammo', 'ammo/ammo.wasm.wasm'])

    writeFileSync(join(destination, 'stale.txt'), 'old')
    expect(run().status).toBe(0)
    expect(listing()).toEqual(first)
    expect(readFileSync(join(destination, 'ammo/ammo.wasm.wasm'), 'utf8')).toBe('wasm')
  })

  it('fails loudly when the source folder is missing, keeping the previous copy', () => {
    expect(run().status).toBe(0)
    rmSync(join(packageDir, 'dist'), { recursive: true })

    const result = run()
    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('missing')
    expect(existsSync(join(destination, 'ammo/ammo.wasm.wasm'))).toBe(true)
  })

  // The package's own install script is an interactive prompt that, left unanswered,
  // copies the same files into public/assets/
  it('keeps the dice-box install script denied', () => {
    const manifest: { allowScripts?: Record<string, boolean> } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    expect(manifest.allowScripts?.['@3d-dice/dice-box']).toBe(false)
  })
})
