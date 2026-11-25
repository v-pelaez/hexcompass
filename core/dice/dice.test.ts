import { describe, expect, it } from 'vitest'
import { formatNotation, parseNotation, roll, seededRng, type DiceNotation } from './index.ts'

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
  ])('acepta %s', (text, canonical) => {
    expect(formatNotation(ok(text)).replace(/^d/, '1d')).toBe(canonical.replace(/^d/, '1d'))
  })

  it('construye el AST', () => {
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
  ])('rechaza "%s" con %s en %i', (text, code, position) => {
    const result = parseNotation(text)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatchObject({ code, position })
  })

  it('acepta los límites exactos', () => {
    expect(parseNotation('100d1000').ok).toBe(true)
  })
})

describe('roll', () => {
  it('es determinista con la misma semilla', () => {
    const notation = ok('4d6kh3+1d8+2')
    expect(roll(notation, seededRng(42))).toEqual(roll(notation, seededRng(42)))
    expect(roll(notation, seededRng(42))).not.toEqual(roll(notation, seededRng(43)))
  })

  it('mantiene los valores dentro del rango', () => {
    const result = roll(ok('100d6'), seededRng(1))
    expect(result.terms[0]!.dice.every(die => die.value >= 1 && die.value <= 6)).toBe(true)
  })

  it('suma términos y modificadores con signo', () => {
    const values = [0.0, 0.99, 0.5]
    let i = 0
    const result = roll(ok('1d6+1d4-2'), () => values[i++]!)
    // d6 -> 1, d4 -> 4, -2
    expect(result.total).toBe(3)
    expect(result.terms.map(term => term.subtotal)).toEqual([1, 4, -2])
  })

  it('descarta los más bajos con kh', () => {
    const values = [0.0, 0.99, 0.5, 0.2] // d6: 1, 6, 4, 2
    let i = 0
    const result = roll(ok('4d6kh3'), () => values[i++]!)
    expect(result.terms[0]!.dice).toEqual([
      { value: 1, kept: false }, { value: 6, kept: true }, { value: 4, kept: true }, { value: 2, kept: true },
    ])
    expect(result.total).toBe(12)
  })

  it('descarta los más altos con kl', () => {
    const values = [0.99, 0.0] // d20: 20, 1
    let i = 0
    const result = roll(ok('2d20kl1'), () => values[i++]!)
    expect(result.terms[0]!.dice).toEqual([{ value: 20, kept: false }, { value: 1, kept: true }])
    expect(result.total).toBe(1)
  })

  it('en un empate descarta el último dado tirado', () => {
    const result = roll(ok('3d6kh1'), () => 0.5)
    expect(result.terms[0]!.dice.map(die => die.kept)).toEqual([true, false, false])
  })

  it('un término negativo resta solo los dados conservados', () => {
    const values = [0.99, 0.0, 0.99]
    let i = 0
    const result = roll(ok('10-2d6kh1'), () => values[i++]!)
    expect(result.total).toBe(4)
  })
})
