// Serves the generated site under its base path, as the real host does. `nuxt preview` cannot:
// it looks for a server build, which a static site does not have.
//
//   node scripts/preview.ts [--port 3000]
import { createReadStream, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { siteConfig } from '../site.config.ts'

const types: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
}

const isFile = (path: string) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false

// File of the site that answers a URL path, if there is one. Folders answer with their index.html
function findFile(root: string, base: string, pathname: string): string | undefined {
  if (!pathname.startsWith(base)) return
  let path: string
  try {
    path = resolve(root, `./${decodeURIComponent(pathname.slice(base.length))}`)
  }
  catch {
    return
  }
  // Nothing outside the site folder, whatever the URL says
  if (path !== root && !path.startsWith(root + sep)) return
  return [path, join(path, 'index.html')].find(isFile)
}

export function createPreviewServer(dir: string, base: string): Server {
  const root = resolve(dir)
  return createServer((request, response) => {
    const { pathname } = new URL(`http://localhost${request.url}`)
    if (pathname === '/' && base !== '/') {
      response.writeHead(302, { location: base }).end()
      return
    }
    const found = findFile(root, base, pathname)
    const file = found ?? join(root, '404.html')
    if (!isFile(file)) {
      response.writeHead(404).end()
      return
    }
    // Without an extension it is a plain text file, such as a LICENSE
    response.writeHead(found ? 200 : 404, { 'content-type': types[extname(file)] ?? 'text/plain; charset=utf-8' })
    createReadStream(file).pipe(response)
  })
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { port: { type: 'string', default: process.env.PORT ?? '3000' } } })
  const dir = fileURLToPath(new URL('../.output/public', import.meta.url))
  if (!isFile(join(dir, 'index.html'))) {
    console.error('There is no generated site: run `npm run generate` first')
    process.exit(1)
  }
  createPreviewServer(dir, siteConfig.basePath).listen(Number(values.port), 'localhost', () => {
    console.log(`Previewing the generated site at http://localhost:${values.port}${siteConfig.basePath}`)
  })
}
