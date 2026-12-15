// Dice notation (`2d6+1d4+3`, `4d6kh3`, `d%`): pure parser and roller, without Vue or storage

export const MAX_DICE = 100
export const MAX_SIDES = 1000
export const MAX_MODIFIER = 100000

export type Sign = 1 | -1

export interface KeepRule {
  // `h` keeps the highest, `l` the lowest
  mode: 'h' | 'l'
  count: number
}

export interface DiceTerm {
  kind: 'dice'
  sign: Sign
  count: number
  sides: number
  keep?: KeepRule
}

export interface ConstantTerm {
  kind: 'constant'
  sign: Sign
  value: number
}

export type Term = DiceTerm | ConstantTerm

export interface DiceNotation {
  terms: Term[]
}

export type DiceErrorCode =
  | 'empty'
  | 'unexpectedChar'
  | 'expectedTerm'
  | 'expectedOperator'
  | 'tooManyDice'
  | 'tooManySides'
  | 'zeroDice'
  | 'zeroSides'
  | 'invalidKeep'
  | 'modifierTooBig'
  | 'formulaFull'

export interface DiceError {
  code: DiceErrorCode
  // Position (0-based) of the failing character in the original input text
  position: number
  // Values for the localized message (limit, character...)
  params: Record<string, string | number>
}

export type ParseResult = { ok: true, notation: DiceNotation } | { ok: false, error: DiceError }

class Failure extends Error {
  constructor(readonly detail: DiceError) {
    super(detail.code)
  }
}

function fail(code: DiceErrorCode, position: number, params: Record<string, string | number> = {}): never {
  throw new Failure({ code, position, params })
}

// Parses the notation; returns the AST or a typed error with its position
export function parseNotation(text: string): ParseResult {
  try {
    return { ok: true, notation: parse(text) }
  } catch (error) {
    if (error instanceof Failure) return { ok: false, error: error.detail }
    throw error
  }
}

function parse(text: string): DiceNotation {
  const src = text.toLowerCase()
  let pos = 0
  let totalDice = 0

  const skip = () => {
    while (pos < src.length && /\s/.test(src[pos]!)) pos++
  }
  const readInt = (): { value: number, start: number } | undefined => {
    const start = pos
    while (pos < src.length && /\d/.test(src[pos]!)) pos++
    return pos === start ? undefined : { value: Number(src.slice(start, pos)), start }
  }

  skip()
  if (pos >= src.length) fail('empty', 0)

  const terms: Term[] = []
  let first = true
  while (true) {
    skip()
    let sign: Sign = 1
    const ch = src[pos]
    if (ch === '+' || ch === '-') {
      sign = ch === '-' ? -1 : 1
      pos++
      skip()
    } else if (!first) {
      fail(pos >= src.length ? 'expectedTerm' : 'expectedOperator', pos)
    }
    first = false

    const termStart = pos
    const count = readInt()
    if (src[pos] === 'd') {
      pos++
      const diceCount = count?.value ?? 1
      if (count && diceCount === 0) fail('zeroDice', count.start)
      let sides: number
      const sidesStart = pos
      if (src[pos] === '%') {
        pos++
        sides = 100
      } else {
        const read = readInt()
        if (!read) fail(pos >= src.length ? 'expectedTerm' : 'unexpectedChar', pos, { char: src[pos] ?? '' })
        sides = read.value
      }
      if (sides === 0) fail('zeroSides', sidesStart)
      if (sides > MAX_SIDES) fail('tooManySides', sidesStart, { max: MAX_SIDES })
      totalDice += diceCount
      if (diceCount > MAX_DICE || totalDice > MAX_DICE) fail('tooManyDice', count?.start ?? termStart, { max: MAX_DICE })
      const term: DiceTerm = { kind: 'dice', sign, count: diceCount, sides }
      if (src[pos] === 'k') {
        pos++
        let mode: 'h' | 'l' = 'h'
        if (src[pos] === 'h' || src[pos] === 'l') {
          mode = src[pos] as 'h' | 'l'
          pos++
        }
        const keepCount = readInt()
        if (!keepCount) fail(pos >= src.length ? 'expectedTerm' : 'unexpectedChar', pos, { char: src[pos] ?? '' })
        if (keepCount.value < 1 || keepCount.value > diceCount) fail('invalidKeep', keepCount.start, { max: diceCount })
        term.keep = { mode, count: keepCount.value }
      }
      terms.push(term)
    } else if (count) {
      if (count.value > MAX_MODIFIER) fail('modifierTooBig', count.start, { max: MAX_MODIFIER })
      terms.push({ kind: 'constant', sign, value: count.value })
    } else {
      fail(pos >= src.length ? 'expectedTerm' : 'unexpectedChar', pos, { char: src[pos] ?? '' })
    }

    skip()
    if (pos >= src.length) break
  }
  return { terms }
}

export type AddDieResult = { ok: true, text: string } | { ok: false, error: DiceError }

// Adds one die to a notation being built: `2d6+3` plus a d6 is `3d6+3`, plus a d8 is `2d6+1d8+3`.
// Subtracted terms and terms with a keep rule are left as they are. A blank text starts a new notation
// and a trailing + or - is completed; any other invalid text is reported, never overwritten
export function addDie(text: string, sides: number): AddDieResult {
  const die: DiceTerm = { kind: 'dice', sign: 1, count: 1, sides }
  const trimmed = text.trim()
  if (!trimmed) return { ok: true, text: formatNotation({ terms: [die] }) }

  const parsed = parseNotation(text)
  if (!parsed.ok) {
    const completed = /[+-]$/.test(trimmed) ? parseNotation(`${trimmed}1d${sides}`) : undefined
    return completed?.ok ? { ok: true, text: formatNotation(completed.notation) } : parsed
  }

  const terms = [...parsed.notation.terms]
  const total = terms.reduce((sum, term) => sum + (term.kind === 'dice' ? term.count : 0), 0)
  if (total >= MAX_DICE) return { ok: false, error: { code: 'formulaFull', position: 0, params: { max: MAX_DICE } } }

  const same = terms.findIndex(term => term.kind === 'dice' && term.sides === sides && term.sign === 1 && !term.keep)
  if (same >= 0) {
    const term = terms[same] as DiceTerm
    terms[same] = { ...term, count: term.count + 1 }
  }
  else {
    // After the last dice term, so the modifiers stay at the end
    terms.splice(terms.findLastIndex(term => term.kind === 'dice') + 1, 0, die)
  }
  return { ok: true, text: formatNotation({ terms }) }
}

// Injectable random generator: returns a number in [0, 1)
export type Rng = () => number

// Seeded generator (mulberry32) for tests and reproducible rolls
export function seededRng(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface DieResult {
  value: number
  // false if the die was dropped by `kh`/`kl`
  kept: boolean
}

export interface DiceTermResult {
  term: Term
  dice: DieResult[]
  // Signed contribution to the total
  subtotal: number
}

export interface RollResult {
  total: number
  terms: DiceTermResult[]
}

// Turns one `rng` draw into a face between 1 and `sides`
function rollDie(sides: number, rng: Rng): number {
  return Math.min(sides, Math.floor(rng() * sides) + 1)
}

// Shared by `roll` and `rollWithValues`: asks `nextFace` for one face per die, in notation order,
// then applies keep rules, signs and subtotals. On a tie when keeping, the last dice rolled are dropped
function evaluate(notation: DiceNotation, nextFace: (sides: number) => number): RollResult {
  const terms = notation.terms.map((term): DiceTermResult => {
    if (term.kind === 'constant') return { term, dice: [], subtotal: term.sign * term.value }
    const dice: DieResult[] = Array.from({ length: term.count }, () => ({
      value: nextFace(term.sides),
      kept: true,
    }))
    if (term.keep) {
      const order = dice.map((die, index) => index).sort((a, b) => {
        const diff = dice[a]!.value - dice[b]!.value
        return (term.keep!.mode === 'h' ? -diff : diff) || a - b
      })
      for (const index of order.slice(term.keep.count)) dice[index]!.kept = false
    }
    const sum = dice.reduce((acc, die) => acc + (die.kept ? die.value : 0), 0)
    return { term, dice, subtotal: term.sign * sum }
  })
  return { total: terms.reduce((acc, item) => acc + item.subtotal, 0), terms }
}

// Rolls every term with random faces
export function roll(notation: DiceNotation, rng: Rng): RollResult {
  return evaluate(notation, sides => rollDie(sides, rng))
}

// Builds the result from predetermined faces (e.g. read from 3D dice), one per die in notation order.
// Faces are truncated and clamped to [1, sides] (NaN counts as 1); surplus values are ignored.
// Dice left without a value are rolled with `fallbackRng`; without it, this throws
export function rollWithValues(notation: DiceNotation, values: readonly number[], fallbackRng?: Rng): RollResult {
  let used = 0
  return evaluate(notation, (sides) => {
    if (used < values.length) {
      const face = Math.trunc(values[used++]!)
      return Number.isNaN(face) ? 1 : Math.min(sides, Math.max(1, face))
    }
    if (!fallbackRng) throw new Error(`rollWithValues: only ${values.length} values given, the notation needs more dice`)
    return rollDie(sides, fallbackRng)
  })
}

// Limits of the 3D tray: the dice the models exist for, and how many fit on the table
export const SIDES_3D: readonly number[] = [4, 6, 8, 10, 12, 20, 100]
export const MAX_DICE_3D = 20

export type Fallback3dReason = 'sides' | 'tooManyDice' | 'reducedMotion' | 'webglUnavailable'

export type Support3d = { supported: true } | { supported: false, reason: Fallback3dReason }

// What the device offers; the caller finds it out, so this module stays free of browser APIs
export interface Environment3d {
  reducedMotion?: boolean
  webgl?: boolean
}

// Whether a notation can be rolled with 3D dice, and if not, the first reason why
export function supports3d(notation: DiceNotation, { reducedMotion = false, webgl = true }: Environment3d = {}): Support3d {
  const dice = notation.terms.filter(term => term.kind === 'dice')
  const no = (reason: Fallback3dReason): Support3d => ({ supported: false, reason })
  if (dice.some(term => !SIDES_3D.includes(term.sides))) return no('sides')
  if (dice.reduce((total, term) => total + term.count, 0) > MAX_DICE_3D) return no('tooManyDice')
  if (reducedMotion) return no('reducedMotion')
  if (!webgl) return no('webglUnavailable')
  return { supported: true }
}

// Canonical text of the notation (`2d6+1d4-3`, `d%` is written `1d100`)
export function formatNotation(notation: DiceNotation): string {
  return notation.terms.map((term, index) => {
    const sign = term.sign === -1 ? '-' : index === 0 ? '' : '+'
    if (term.kind === 'constant') return `${sign}${term.value}`
    const keep = term.keep ? `k${term.keep.mode}${term.keep.count}` : ''
    return `${sign}${term.count}d${term.sides}${keep}`
  }).join('')
}
