import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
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

// The Forgejo files are public, so they must hold no private connection detail: those come
// from Actions variables. These are fragments, not whole values, on purpose.
const forgejoDir = join(process.cwd(), '.forgejo')
const forbidden = ['20329', '.home.', 'forgejo-dropoff', 'IGxvxl3uv', 'REDACTED', 'ssh-ed25519 AAAA']

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)])

// Returns the text of every `run:` step: a block (`run: |`, `run: >-`, ...) is the more
// indented lines that follow it, and `run: command` is the rest of its own line.
// A block ends at the first non-blank line that is not indented deeper than `run:`.
const runBlocks = (yaml: string): string[] => {
  const lines = yaml.split(/\r?\n/)
  const blocks: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const match = /^(\s*)(?:- )?run:\s*(.*)$/.exec(lines[i]!)
    if (!match) continue
    const indent = match[1]!.length + (lines[i]!.includes('- run:') ? 2 : 0)
    const inline = match[2]!
    if (!/^[|>][+-]?\d*\s*(#.*)?$/.test(inline)) {
      blocks.push(inline)
      continue
    }
    const body: string[] = []
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j]!
      if (line.trim() !== '' && line.length - line.trimStart().length <= indent) break
      body.push(line)
    }
    blocks.push(body.join('\n'))
  }
  return blocks
}

describe('.forgejo files', () => {
  const files = filesUnder(forgejoDir)
  const workflows = files.filter(file => /\.ya?ml$/.test(file))

  it('finds the README and the three workflows', () => {
    expect(files.length).toBeGreaterThanOrEqual(4)
    expect(workflows.length).toBeGreaterThanOrEqual(3)
  })

  it.each(forbidden)('has no file containing %s', (fragment) => {
    const offenders = files.filter(file => readFileSync(file, 'utf8').includes(fragment))
    expect(offenders).toEqual([])
  })

  it('has no ${{ }} expression inside a run block', () => {
    const offenders = workflows.flatMap(file =>
      runBlocks(readFileSync(file, 'utf8')).filter(block => block.includes('${{')).map(() => file))
    expect(offenders).toEqual([])
  })

  it('finds run blocks to check', () => {
    const total = workflows.reduce((sum, file) => sum + runBlocks(readFileSync(file, 'utf8')).length, 0)
    expect(total).toBeGreaterThan(10)
  })
})

describe('run block detector', () => {
  const bad = [
    'steps:',
    '  - name: Block',
    '    run: |',
    '      set -e',
    '      echo "${{ secrets.X }}"',
    '  - name: One line',
    '    run: echo ${{ github.ref }}',
    '  - name: Fine',
    '    env:',
    '      X: ${{ secrets.X }}',
    '    run: |',
    '      echo "$X"',
    '    shell: bash',
    '',
  ].join('\n')

  it('sees the expression in a multi-line block and in a one-line run, not in env', () => {
    const offending = runBlocks(bad).filter(block => block.includes('${{'))
    expect(runBlocks(bad)).toHaveLength(3)
    expect(offending).toHaveLength(2)
  })

  it('does not run past the end of a block', () => {
    expect(runBlocks(bad)[2]).toBe('      echo "$X"')
  })
})
