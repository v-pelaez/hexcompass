import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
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

// The repository is public, so no tracked file may hold a private connection detail: those
// come from Actions variables and secrets. This test only knows GENERIC patterns, so it
// leaks nothing itself. Exact private values are checked from an untracked source (below).
const root = process.cwd()
const forgejoDir = join(root, '.forgejo')

const binaryExtension = /\.(png|jpe?g|gif|webp|avif|ico|bmp|svgz|woff2?|ttf|otf|eot|pdf|zip|gz|tgz|mp[34]|webm|ogg|wasm)$/i
const trackedFiles = (): string[] => {
  const result = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (result.status !== 0) return []
  return result.stdout.split('\0').filter(name => name !== '' && !binaryExtension.test(name))
}
// Text of every tracked file; a file with a NUL byte is binary and is skipped
const readTracked = (): { file: string, text: string }[] =>
  trackedFiles().flatMap((file) => {
    const path = join(root, file)
    if (!existsSync(path)) return []
    const buffer = readFileSync(path)
    return buffer.includes(0) ? [] : [{ file, text: buffer.toString('utf8') }]
  })

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)])

// Private values from places git never tracks: the PRIVATE_LITERALS variable (one value per
// line or comma separated) and the ignored file `.private-literals` (one per line, `#` comments)
const privateLiterals = (): string[] => {
  const fromEnv = (process.env.PRIVATE_LITERALS ?? '').split(/[\n,]/)
  const listFile = join(root, '.private-literals')
  const fromFile = existsSync(listFile)
    ? readFileSync(listFile, 'utf8').split(/\r?\n/).filter(line => !line.trimStart().startsWith('#'))
    : []
  return [...fromEnv, ...fromFile].map(value => value.trim()).filter(value => value !== '')
}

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

// Pieces are joined so that this file does not contain the marker it looks for
const placeholderMarker = 'REDAC' + 'TED'
const sshKeyMaterial = /\b(ssh-(ed25519|rsa|dss)|ecdsa-sha2-nistp\d+) AAAA/

// The full text of each sftp/ssh/scp command, with its backslash continuation lines
const remoteCommands = (script: string): string[] =>
  script.match(/^[ \t]*(?:sftp|ssh|scp)\b(?:[^\n]*\\\n)*[^\n]*/gm) ?? []

describe('tracked files', () => {
  const tracked = readTracked()
  const literals = privateLiterals()

  it('finds files to scan', () => {
    expect(tracked.length).toBeGreaterThan(20)
  })

  it('holds no SSH public key material', () => {
    expect(tracked.filter(({ text }) => sshKeyMaterial.test(text)).map(({ file }) => file)).toEqual([])
  })

  it('holds no redaction placeholder marker', () => {
    expect(tracked.filter(({ text }) => text.includes(placeholderMarker)).map(({ file }) => file)).toEqual([])
  })

  // Values come from PRIVATE_LITERALS or the ignored .private-literals file, never from git
  it.runIf(literals.length > 0)('holds none of the private literals', () => {
    const offenders = tracked.flatMap(({ file, text }) =>
      literals.filter(value => text.includes(value)).map(() => file))
    expect(offenders).toEqual([])
  })
  it.skipIf(literals.length > 0)(
    'holds none of the private literals (skipped: set PRIVATE_LITERALS or create .private-literals)',
    () => {},
  )
})

describe('.forgejo files', () => {
  const files = filesUnder(forgejoDir)
  const workflows = files.filter(file => /\.ya?ml$/.test(file))
  const scripts = workflows.flatMap(file => runBlocks(readFileSync(file, 'utf8')))

  it('finds the README and the three workflows', () => {
    expect(files.length).toBeGreaterThanOrEqual(4)
    expect(workflows.length).toBeGreaterThanOrEqual(3)
  })

  it('gives the sftp/ssh port only as "$VPS_PORT"', () => {
    const commands = scripts.flatMap(remoteCommands)
    expect(commands.length).toBeGreaterThan(0)
    const ports = commands.flatMap(command => [...command.matchAll(/\s-[Pp]\s*(\S+)/g)].map(match => match[1]))
    expect(ports.length).toBeGreaterThan(0)
    expect(ports.filter(port => port !== '"$VPS_PORT"')).toEqual([])
  })

  it('gives the sftp target only as "${DROPOFF_USER}@${VPS_HOST}"', () => {
    const targets = scripts.flatMap(remoteCommands).flatMap(command => command.match(/\S*@\S*/g) ?? [])
    expect(targets.length).toBeGreaterThan(0)
    expect(targets.filter(target => target !== '"${DROPOFF_USER}@${VPS_HOST}"')).toEqual([])
  })

  it('builds IMAGE= only from $REGISTRY_HOST/$GITHUB_REPOSITORY', () => {
    const values = scripts.flatMap(script => [...script.matchAll(/\bIMAGE=(\S+)/g)].map(match => match[1]))
    expect(values.length).toBeGreaterThan(0)
    expect(values.filter(value => value !== '"$REGISTRY_HOST/$GITHUB_REPOSITORY"')).toEqual([])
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
