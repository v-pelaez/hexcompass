import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createPreviewServer } from './preview.ts'

describe('preview server', () => {
  let work: string
  let server: Server
  let origin: string

  const get = (path: string) => fetch(`${origin}${path}`, { redirect: 'manual' })

  beforeAll(async () => {
    work = mkdtempSync(join(tmpdir(), 'preview-'))
    const site = join(work, 'public')
    mkdirSync(join(site, 'about'), { recursive: true })
    writeFileSync(join(site, 'about', 'index.html'), 'about')
    writeFileSync(join(site, '404.html'), 'not found')
    writeFileSync(join(site, 'ammo.wasm.wasm'), 'wasm')
    writeFileSync(join(site, 'LICENSE'), 'MIT License')
    writeFileSync(join(work, 'secret.txt'), 'secret')
    server = createPreviewServer(site, '/base/')
    // 127.0.0.1 and not `localhost`: in some containers `localhost` is both ::1 and
    // 127.0.0.1, so the server could listen on one and fetch go to the other.
    await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })

  afterAll(async () => {
    await new Promise(done => server.close(done))
    rmSync(work, { recursive: true, force: true })
  })

  it('serves the files under the base path with their content type', async () => {
    const wasm = await get('/base/ammo.wasm.wasm')
    expect(wasm.status).toBe(200)
    expect(wasm.headers.get('content-type')).toBe('application/wasm')
    expect(await (await get('/base/LICENSE')).text()).toBe('MIT License')
    expect(await (await get('/base/about')).text()).toBe('about')
  })

  it('sends the root to the base path', async () => {
    const response = await get('/')
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/base/')
  })

  it.each(['/base/missing.js', '/ammo.wasm.wasm', '/base/..%2Fsecret.txt', '/base/%E0%A4%A'])('answers %s with the 404 page', async (path) => {
    const response = await get(path)
    expect(response.status).toBe(404)
    expect(await response.text()).toBe('not found')
  })
})
