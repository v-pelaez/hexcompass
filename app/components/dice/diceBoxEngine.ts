// Loads @3d-dice/dice-box on demand and keeps a single instance of it. The library has no way to
// release its web workers and WebGL context (it keeps the workers private and hands the canvas to
// one of them), so a new instance per visit would pile them up: instead its host element is moved
// into whichever tray is on screen, and only a few replacements of a broken instance are allowed
import type DiceBox from '@3d-dice/dice-box'

// Reasons the tray can fail to give a result; `cancelled` is the player's own doing
export type TrayFailure = 'webglUnavailable' | 'rollFailed' | 'cancelled'

export class TrayError extends Error {
  constructor(readonly reason: TrayFailure) {
    super(reason)
  }
}

// Downloading and starting the 3D engine can take a while on a slow connection
export const LOAD_TIMEOUT_MS = 30_000
// Dice settle in a few seconds; past this they are considered stuck
export const ROLL_TIMEOUT_MS = 15_000
// Instances per page load, each broken one staying alive. Browsers allow only about 16 WebGL contexts
export const MAX_ENGINES = 3

const HOST_ID = 'dice-box-host'

let engine: { host: HTMLElement, started: Promise<DiceBox> } | undefined
let engines = 0

export function withTimeout<T>(promise: Promise<T>, ms: number, reason: TrayFailure): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new TrayError(reason)), ms)
    promise.then(resolve, reject).finally(() => clearTimeout(timer))
  })
}

// Forgets the instance, so that whatever it still reports reaches nobody
export function discardDiceBox() {
  engine?.host.remove()
  engine = undefined
}

// Back to the state of a freshly loaded page, for tests
export function resetDiceBox() {
  discardDiceBox()
  engines = 0
}

async function start(assetPath: string): Promise<DiceBox> {
  const { default: Box } = await import('@3d-dice/dice-box')
  if (engines >= MAX_ENGINES) throw new TrayError('webglUnavailable')
  const box = new Box({ container: `#${HOST_ID}`, assetPath, scale: 9 })
  engines++
  await box.init()
  // A theme that fails to load is only logged by the library, and every later roll would throw
  if (!box.themesLoadedData.default) throw new TrayError('webglUnavailable')
  return box
}

// Puts the dice canvas inside `container` (which must be in the document) and resolves once the
// dice are ready to roll. The timeout only stops this caller's wait: a start still in progress is
// kept, and the next call joins it instead of creating a second instance
export function attachDiceBox(container: HTMLElement, assetPath: string): Promise<DiceBox> {
  if (engine) {
    container.append(engine.host)
    // The canvas may have been resized while it was away
    window.dispatchEvent(new Event('resize'))
  }
  else {
    const host = document.createElement('div')
    host.id = HOST_ID
    host.className = 'size-full'
    container.append(host)
    const current = { host, started: start(assetPath) }
    engine = current
    current.started.catch(() => {
      if (engine === current) discardDiceBox()
    })
  }
  return withTimeout(engine.started, LOAD_TIMEOUT_MS, 'webglUnavailable')
}
