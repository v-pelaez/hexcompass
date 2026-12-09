import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// Runs the image verification and staging scripts against hand-made tar files, so no
// Docker is needed. Skipped where bash, tar or node are not available to the scripts.
const commit = '0123456789abcdef0123456789abcdef01234567'
const otherCommit = 'fedcba9876543210fedcba9876543210fedcba98'

function sh(cwd: string, script: string, args: string[]) {
  return spawnSync('bash', [script, ...args], { cwd, encoding: 'utf8' })
}

const probe = spawnSync('bash', ['-c', 'command -v tar && command -v node'], { encoding: 'utf8' })
const canRun = probe.status === 0

type Entry = { name: string; type?: 'file' | 'dir' | 'symlink' | 'hardlink'; data?: string | Buffer; link?: string }

// Minimal ustar writer: enough to describe the entry types the checks care about
function tar(entries: Entry[]): Buffer {
  const blocks: Buffer[] = []
  const typeFlags = { file: '0', dir: '5', symlink: '2', hardlink: '1' }
  for (const entry of entries) {
    const type = entry.type ?? 'file'
    const data = Buffer.from(entry.data ?? '')
    const header = Buffer.alloc(512)
    header.write(entry.name, 0, 100)
    header.write(type === 'dir' ? '0000755\0' : '0000644\0', 100)
    header.write('0000000\0', 108)
    header.write('0000000\0', 116)
    header.write(`${data.length.toString(8).padStart(11, '0')}\0`, 124)
    header.write('00000000000\0', 136)
    header.write('        ', 148)
    header.write(typeFlags[type], 156)
    header.write(entry.link ?? '', 157, 100)
    header.write('ustar\0', 257)
    header.write('00', 263)
    let sum = 0
    for (const byte of header) sum += byte
    header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148)
    blocks.push(header)
    if (data.length > 0) {
      blocks.push(data, Buffer.alloc((512 - (data.length % 512)) % 512))
    }
  }
  blocks.push(Buffer.alloc(1024))
  return Buffer.concat(blocks)
}

const versionJson = (value: string) => ({ name: 'site/version.json', data: `{"commit":"${value}"}\n` })
const goodEntries: Entry[] = [
  { name: 'site/', type: 'dir' },
  { name: 'site/index.html', data: '<html></html>' },
  { name: 'site/.well-known/', type: 'dir' },
  { name: 'site/.well-known/security.txt', data: 'Contact: none' },
  { name: 'site/.gitignore', data: 'x' },
  versionJson(commit),
]

describe.skipIf(!canRun)('verify-site-image.sh', () => {
  let dir: string
  const script = join(process.cwd(), 'scripts', 'verify-site-image.sh').replaceAll('\\', '/')

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'verify-site-image-'))
  })
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  // The archives are given by a relative name: with a drive letter (C:), GNU tar on
  // Windows would take the part before the colon for a remote host
  function verify(entries: Entry[], expected = commit) {
    writeFileSync(join(dir, 'layer.tar'), tar(entries))
    return sh(dir, script, ['layer.tar', expected])
  }

  it('accepts a clean site, including hidden files that are not secrets', () => {
    const result = verify(goodEntries)
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('site/.well-known/security.txt')
  })

  // A `docker save` archive holds a manifest.json that lists the layer files
  function verifyImage(layerEntries: Entry[]) {
    const manifest = JSON.stringify([{ Config: 'config.json', Layers: ['blobs/layer.tar'] }])
    writeFileSync(
      join(dir, 'image.tar'),
      tar([
        { name: 'manifest.json', data: manifest },
        { name: 'blobs/layer.tar', data: tar(layerEntries) },
      ]),
    )
    return sh(dir, script, ['image.tar', commit])
  }

  it('accepts a docker save archive', () => {
    const result = verifyImage(goodEntries)
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
  })

  it('checks the layers of a docker save archive', () => {
    const result = verifyImage([...goodEntries, { name: 'site/.env', data: 'SECRET=1' }])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('environment file')
  })

  it('rejects a symlink', () => {
    const result = verify([...goodEntries, { name: 'site/link', type: 'symlink', link: '/etc/passwd' }])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('neither a file nor a directory')
  })

  it('rejects a hard link', () => {
    const result = verify([...goodEntries, { name: 'site/copy', type: 'hardlink', link: 'site/index.html' }])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('neither a file nor a directory')
  })

  it.each(['site/.env', 'site/.env.production', 'site/nested/.envrc'])('rejects the environment file %s', (name) => {
    const result = verify([...goodEntries, { name, data: 'SECRET=1' }])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('environment file')
  })

  it.each(['site/.git/config', 'site/.git/', 'site/sub/.git/HEAD', 'site/.gitmodules'])('rejects git metadata %s', (name) => {
    const result = verify([...goodEntries, { name, data: 'x' }])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('git metadata')
  })

  it.each(['etc/passwd', 'sitemap/index.html', 'site/../etc/passwd', '/site/index.html'])('rejects the path %s outside /site/', (name) => {
    const result = verify([...goodEntries, { name, data: 'x' }])
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/outside \/site\/|unsafe path/)
  })

  it('rejects a missing version.json', () => {
    const result = verify(goodEntries.filter((entry) => entry.name !== 'site/version.json'))
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('version.json is missing')
  })

  it('rejects a version.json that is not valid JSON', () => {
    const result = verify([...goodEntries.filter((entry) => entry.name !== 'site/version.json'), { name: 'site/version.json', data: '{commit' }])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('not valid JSON')
  })

  it('rejects a version.json without a full commit', () => {
    const result = verify([...goodEntries.filter((entry) => entry.name !== 'site/version.json'), versionJson('abc123')])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('no 40-character commit')
  })

  it('rejects a version.json for another commit', () => {
    const result = verify(goodEntries, otherCommit)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('expected ' + otherCommit)
  })

  it('rejects an expected commit that is not a full sha', () => {
    const result = verify(goodEntries, 'abc123')
    expect(result.status).toBe(2)
  })
})

describe.skipIf(!canRun)('stage-site-image.sh', () => {
  let dir: string
  const script = join(process.cwd(), 'scripts', 'stage-site-image.sh').replaceAll('\\', '/')

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'stage-site-image-'))
    mkdirSync(join(dir, 'public', '.well-known'), { recursive: true })
    writeFileSync(join(dir, 'public', 'index.html'), '<html></html>')
    writeFileSync(join(dir, 'public', '.well-known', 'security.txt'), 'Contact: none')
  })
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('copies the site with hidden files and writes version.json', () => {
    const result = sh(dir, script, ['public', commit, 'context'])
    expect(result.status).toBe(0)
    expect(readFileSync(join(dir, 'context', 'site', '.well-known', 'security.txt'), 'utf8')).toBe('Contact: none')
    expect(JSON.parse(readFileSync(join(dir, 'context', 'site', 'version.json'), 'utf8'))).toEqual({ commit })
  })

  it('rejects a commit that is not a full sha', () => {
    expect(sh(dir, script, ['public', 'main', 'context']).status).toBe(2)
  })

  it('rejects a missing site directory', () => {
    expect(sh(dir, script, ['missing', commit, 'context']).status).toBe(1)
  })
})
