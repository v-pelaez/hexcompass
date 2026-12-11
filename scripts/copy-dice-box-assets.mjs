// Copies the static runtime files of @3d-dice/dice-box (physics binary, meshes and
// default theme) into public/dice-box/, so the site serves them itself instead of a
// CDN. The folder is generated: it is git-ignored and replaced on every run.
//
//   node scripts/copy-dice-box-assets.mjs [package-dir] [destination-dir]
import { copyFileSync, cpSync, existsSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const [
  packageDir = join(root, 'node_modules/@3d-dice/dice-box'),
  destination = join(root, 'public/dice-box'),
] = process.argv.slice(2).map(path => resolve(path))

const assets = join(packageDir, 'dist/assets')
const license = join(packageDir, 'LICENSE')

// Checked before anything is removed, so a broken install keeps the previous copy
for (const source of [assets, license]) {
  if (!existsSync(source)) {
    console.error(`Cannot copy the dice-box assets, missing: ${source}`)
    process.exit(1)
  }
}

rmSync(destination, { recursive: true, force: true })
cpSync(assets, destination, { recursive: true })
// The MIT license asks for its notice to travel with every copy
copyFileSync(license, join(destination, 'LICENSE'))
