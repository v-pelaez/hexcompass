// Notación de dados (`2d6+1d4+3`, `4d6kh3`, `d%`): analizador y tirador puros, sin Vue ni almacenamiento

export const MAX_DICE = 100
export const MAX_SIDES = 1000
export const MAX_MODIFIER = 100000

export type Sign = 1 | -1

export interface KeepRule {
  // `h` conserva los más altos, `l` los más bajos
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

export interface DiceError {
  code: DiceErrorCode
  // Posición (base 0) del carácter de la entrada de texto original donde falla
  position: number
  // Valores para el mensaje localizado (límite, carácter...)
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

// Analiza la notación; devuelve el AST o un error tipado con su posición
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

// Generador aleatorio inyectable: devuelve un número en [0, 1)
export type Rng = () => number

// Generador con semilla (mulberry32) para pruebas y tiradas reproducibles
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
  // false si el dado se descartó por `kh`/`kl`
  kept: boolean
}

export interface DiceTermResult {
  term: Term
  dice: DieResult[]
  // Aporte al total con su signo
  subtotal: number
}

export interface RollResult {
  total: number
  terms: DiceTermResult[]
}

// Tira todos los términos; ante empate al conservar, se descartan los últimos dados tirados
export function roll(notation: DiceNotation, rng: Rng): RollResult {
  const terms = notation.terms.map((term): DiceTermResult => {
    if (term.kind === 'constant') return { term, dice: [], subtotal: term.sign * term.value }
    const dice: DieResult[] = Array.from({ length: term.count }, () => ({
      value: Math.min(term.sides, Math.floor(rng() * term.sides) + 1),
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

// Texto canónico de la notación (`2d6+1d4-3`, `d%` se escribe `1d100`)
export function formatNotation(notation: DiceNotation): string {
  return notation.terms.map((term, index) => {
    const sign = term.sign === -1 ? '-' : index === 0 ? '' : '+'
    if (term.kind === 'constant') return `${sign}${term.value}`
    const keep = term.keep ? `k${term.keep.mode}${term.keep.count}` : ''
    return `${sign}${term.count}d${term.sides}${keep}`
  }).join('')
}
