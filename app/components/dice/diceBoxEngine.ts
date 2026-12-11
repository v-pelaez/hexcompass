// Loads @3d-dice/dice-box on demand and keeps a single instance of it. The library has no way to
// release its web workers and WebGL context, so a new instance per visit would pile them up:
// instead its host element is moved into whichever tray is on screen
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

const HOST_ID = 'dice-box-host'

let engine: { host: HTMLElement, ready: Promise<DiceBox> } | undefined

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

async function start(assetPath: string): Promise<DiceBox> {
  const { default: Box } = await import('@3d-dice/dice-box')
  const box = new Box({ container: `#${HOST_ID}`, assetPath, scale: 9 })
  await box.init()
  // A theme that fails to load is only logged by the library, and every later roll would throw
  if (!box.themesLoadedData.default) throw new TrayError('webglUnavailable')
  return box
}

// Puts the dice canvas inside `container` (which must be in the document) and resolves once the
// dice are ready to roll
export function attachDiceBox(container: HTMLElement, assetPath: string): Promise<DiceBox> {
  if (engine) {
    container.append(engine.host)
    // The canvas may have been resized while it was away
    window.dispatchEvent(new Event('resize'))
    return engine.ready
  }
  const host = document.createElement('div')
  host.id = HOST_ID
  host.className = 'size-full'
  container.append(host)
  const current = { host, ready: withTimeout(start(assetPath), LOAD_TIMEOUT_MS, 'webglUnavailable') }
  engine = current
  current.ready.catch(() => {
    if (engine === current) discardDiceBox()
  })
  return current.ready
}
