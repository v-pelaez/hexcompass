import { describe, expect, it } from 'vitest'
import { addDie, formatNotation, parseNotation, roll, rollWithValues, seededRng, supports3d, type DiceNotation } from './index.ts'

function ok(text: string): DiceNotation {
  const result = parseNotation(text)
  if (!result.ok) throw new Error(`${text}: ${result.error.code}`)
  return result.notation
}

describe('parseNotation', () => {
  it.each([
    ['d20', 'd20'],
    ['1d20', '1d20'],
    ['2d6+3', '2d6+3'],
    ['2d6+1d4+3', '2d6+1d4+3'],
    ['  2D6 - 1 ', '2d6-1'],
    ['-1d4+5', '-1d4+5'],
    ['4d6kh3', '4d6kh3'],
    ['2d20kl1', '2d20kl1'],
    ['2d20k1', '2d20kh1'],
    ['d%', '1d100'],
    ['2d%', '2d100'],
    ['d100', '1d100'],
    ['7', '7'],
  ])('accepts %s', (text, canonical) => {
    expect(formatNotation(ok(text)).replace(/^d/, '1d')).toBe(canonical.replace(/^d/, '1d'))
  })

  it('builds the AST', () => {
    expect(ok('4d6kh3-2').terms).toEqual([
      { kind: 'dice', sign: 1, count: 4, sides: 6, keep: { mode: 'h', count: 3 } },
      { kind: 'constant', sign: -1, value: 2 },
    ])
  })

  it.each([
    ['', 'empty', 0],
    ['   ', 'empty', 0],
    ['2d', 'expectedTerm', 2],
    ['2d6+', 'expectedTerm', 4],
    ['2d6 3', 'expectedOperator', 4],
    ['2x6', 'expectedOperator', 1],
    ['abc', 'unexpectedChar', 0],
    ['0d6', 'zeroDice', 0],
    ['1d0', 'zeroSides', 2],
    ['101d6', 'tooManyDice', 0],
    ['60d6+50d4', 'tooManyDice', 5],
    ['1d1001', 'tooManySides', 2],
    ['4d6kh5', 'invalidKeep', 5],
    ['4d6kh0', 'invalidKeep', 5],
    ['4d6kh', 'expectedTerm', 5],
    ['1000000', 'modifierTooBig', 0],
  ])('rejects "%s" with %s at %i', (text, code, position) => {
    const result = parseNotation(text)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatchObject({ code, position })
  })

  it('accepts the exact limits', () => {
    expect(parseNotation('100d1000').ok).toBe(true)
  })
})

describe('roll', () => {
  it('is deterministic with the same seed', () => {
    const notation = ok('4d6kh3+1d8+2')
    expect(roll(notation, seededRng(42))).toEqual(roll(notation, seededRng(42)))
    expect(roll(notation, seededRng(42))).not.toEqual(roll(notation, seededRng(43)))
  })

  it('keeps values within range', () => {
    const result = roll(ok('100d6'), seededRng(1))
    expect(result.terms[0]!.dice.every(die => die.value >= 1 && die.value <= 6)).toBe(true)
  })

  it('adds terms and signed modifiers', () => {
    const values = [0.0, 0.99, 0.5]
    let i = 0
    const result = roll(ok('1d6+1d4-2'), () => values[i++]!)
    // d6 -> 1, d4 -> 4, -2
    expect(result.total).toBe(3)
    expect(result.terms.map(term => term.subtotal)).toEqual([1, 4, -2])
  })

  it('drops the lowest with kh', () => {
    const values = [0.0, 0.99, 0.5, 0.2] // d6: 1, 6, 4, 2
    let i = 0
    const result = roll(ok('4d6kh3'), () => values[i++]!)
    expect(result.terms[0]!.dice).toEqual([
      { value: 1, kept: false }, { value: 6, kept: true }, { value: 4, kept: true }, { value: 2, kept: true },
    ])
    expect(result.total).toBe(12)
  })

  it('drops the highest with kl', () => {
    const values = [0.99, 0.0] // d20: 20, 1
    let i = 0
    const result = roll(ok('2d20kl1'), () => values[i++]!)
    expect(result.terms[0]!.dice).toEqual([{ value: 20, kept: false }, { value: 1, kept: true }])
    expect(result.total).toBe(1)
  })

  it('on a tie drops the last die rolled', () => {
    const result = roll(ok('3d6kh1'), () => 0.5)
    expect(result.terms[0]!.dice.map(die => die.kept)).toEqual([true, false, false])
  })

  it('a negative term only subtracts the kept dice', () => {
    const values = [0.99, 0.0, 0.99]
    let i = 0
    const result = roll(ok('10-2d6kh1'), () => values[i++]!)
    expect(result.total).toBe(4)
  })
})

describe('rollWithValues', () => {
  it.each(['4d6kh3', '2d20kl1', '2d8+1d6-3', 'd%', '10-3d6kl2+4d6kh1'])('matches roll() for %s', (text) => {
    const notation = ok(text)
    for (let seed = 0; seed < 50; seed++) {
      const expected = roll(notation, seededRng(seed))
      const values = expected.terms.flatMap(term => term.dice.map(die => die.value))
      expect(rollWithValues(notation, values)).toEqual(expected)
    }
  })

  it('truncates and clamps values to the die faces', () => {
    const result = rollWithValues(ok('6d6'), [0, -4, 7, 3.9, Infinity, Number.NaN])
    expect(result.terms[0]!.dice.map(die => die.value)).toEqual([1, 1, 6, 3, 6, 1])
    expect(result.total).toBe(18)
  })

  it('ignores surplus values', () => {
    expect(rollWithValues(ok('1d6+1'), [4, 5]).total).toBe(5)
  })

  it('uses the fallback rng when values run out', () => {
    const result = rollWithValues(ok('2d6+1d8'), [2], () => 0.99)
    expect(result.terms.map(term => term.dice.map(die => die.value))).toEqual([[2, 6], [8]])
    expect(result.total).toBe(16)
  })

  it('throws when values run out and there is no fallback', () => {
    expect(() => rollWithValues(ok('2d6'), [3])).toThrow('only 1 values given')
  })
})

describe('supports3d', () => {
  it('accepts every standard die, up to 20 dice', () => {
    expect(supports3d(ok('1d4+1d6+1d8+1d10+1d12+1d20+d%+3'))).toEqual({ supported: true })
    expect(supports3d(ok('10d6+10d20'), { reducedMotion: false, webgl: true })).toEqual({ supported: true })
  })

  it.each([
    ['sides', '1d20+1d7', {}],
    ['tooManyDice', '11d6+10d4', {}],
    ['reducedMotion', '1d20', { reducedMotion: true }],
    ['webglUnavailable', '1d20', { webgl: false }],
  ] as const)('reports %s', (reason, text, environment) => {
    expect(supports3d(ok(text), environment)).toEqual({ supported: false, reason })
  })
})

describe('addDie', () => {
  it.each([
    ['', 6, '1d6'],
    ['  ', 100, '1d100'],
    ['1d6', 6, '2d6'],
    ['2d6', 8, '2d6+1d8'],
    ['2d6+3', 6, '3d6+3'],
    ['2d6+3', 8, '2d6+1d8+3'],
    ['5-2', 4, '1d4+5-2'],
    ['4d6kh3', 6, '4d6kh3+1d6'],
    ['-1d6', 6, '-1d6+1d6'],
    ['d%', 100, '2d100'],
    ['2d6 + ', 8, '2d6+1d8'],
    ['2d6-', 4, '2d6-1d4'],
  ] as const)('adds to "%s" a d%i: %s', (text, sides, expected) => {
    expect(addDie(text, sides)).toEqual({ ok: true, text: expected })
  })

  it('reports an invalid notation instead of replacing it', () => {
    expect(addDie('2x', 6)).toMatchObject({ ok: false, error: { code: 'expectedOperator' } })
  })

  it('never goes past the dice limit', () => {
    expect(addDie('99d6', 8)).toEqual({ ok: true, text: '99d6+1d8' })
    expect(addDie('99d6+1d8', 8)).toMatchObject({ ok: false, error: { code: 'formulaFull' } })
  })
})
