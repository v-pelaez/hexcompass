import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// Only the argument checks and the missing-tools message: a real build needs skopeo and
// tar, which are checked in CI. Skipped where bash is not available.
const commit = '0123456789abcdef0123456789abcdef01234567'
const script = join(process.cwd(), 'scripts', 'build-site-image.sh').replaceAll('\\', '/')
const probe = spawnSync('bash', ['-c', 'command -v skopeo'], { encoding: 'utf8' })
const canRun = spawnSync('bash', ['-c', 'true']).status === 0
// On a machine that has skopeo installed there is no "missing tool" to see
const hasSkopeo = probe.status === 0

describe.skipIf(!canRun)('build-site-image.sh', () => {
  let dir: string

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'build-site-image-'))
    mkdirSync(join(dir, 'context', 'site'), { recursive: true })
  })
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  const run = (args: string[]) => spawnSync('bash', [script, ...args], { cwd: dir, encoding: 'utf8' })

  it('needs three arguments', () => {
    const result = run(['context'])
    expect(result.status).toBe(2)
    expect(result.stderr).toContain('Usage')
  })

  it('rejects a commit that is not a full sha', () => {
    const result = run(['context', 'abc123', 'out'])
    expect(result.status).toBe(2)
    expect(result.stderr).toContain('40-character')
  })

  it('rejects a context without a site folder', () => {
    const result = run(['missing', commit, 'out'])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('no site/ folder')
  })

  // The arguments are valid here, so this only fails on the tool check
  it.skipIf(hasSkopeo)('says which tool is missing, after the arguments are checked', () => {
    const result = run(['context', commit, 'out'])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('skopeo is not installed')
  })
})
