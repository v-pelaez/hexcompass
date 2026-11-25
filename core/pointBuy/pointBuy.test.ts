import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { systemProfileSchema } from '../validation/index.ts'
import { canDecrease, canIncrease, getModifier, getRemaining, getSpent, initialScores } from './index.ts'
import type { PointBuyRules } from './index.ts'

function loadRules(file: string): PointBuyRules {
  const raw: unknown = JSON.parse(readFileSync(join(process.cwd(), 'data', 'systems', file), 'utf8'))
  const rules = systemProfileSchema.parse(raw).pointBuy
  if (!rules) throw new Error(`${file} has no pointBuy`)
  return rules
}

describe.each(['dnd5e-2014.json', 'dnd5e-2024.json'])('point buy con %s', (file) => {
  const rules = loadRules(file)

  it('todo a 8 gasta 0 y quedan 27', () => {
    const scores = initialScores(rules)
    expect(Object.keys(scores)).toEqual(rules.attributeKeys)
    expect(getSpent(rules, scores)).toBe(0)
    expect(getRemaining(rules, scores)).toBe(27)
  })

  it('15/15/15/8/8/8 gasta 27', () => {
    const scores = { str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 }
    expect(getSpent(rules, scores)).toBe(27)
    expect(getRemaining(rules, scores)).toBe(0)
  })

  it('canIncrease es false en el máximo y sin presupuesto', () => {
    const scores = { str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 }
    expect(canIncrease(rules, scores, 'str')).toBe(false)
    expect(canIncrease(rules, scores, 'int')).toBe(false)
    // 14 -> 15 cuesta 2 y solo queda 1
    const tight = { str: 14, dex: 14, con: 14, int: 11, wis: 10, cha: 8 }
    expect(getRemaining(rules, tight)).toBe(1)
    expect(canIncrease(rules, tight, 'str')).toBe(false)
    expect(canIncrease(rules, tight, 'int')).toBe(true)
  })

  it('canIncrease es true con presupuesto y hueco', () => {
    expect(canIncrease(rules, initialScores(rules), 'str')).toBe(true)
  })

  it('canDecrease es false en el mínimo', () => {
    const scores = { ...initialScores(rules), dex: 10 }
    expect(canDecrease(rules, scores, 'str')).toBe(false)
    expect(canDecrease(rules, scores, 'dex')).toBe(true)
  })

  it('modificadores d20 estándar', () => {
    const expected: Record<number, number> = { 8: -1, 9: -1, 10: 0, 11: 0, 12: 1, 13: 1, 14: 2, 15: 2 }
    for (const [score, modifier] of Object.entries(expected)) {
      expect(getModifier(rules, Number(score))).toBe(modifier)
    }
  })
})

describe('modificador por tabla', () => {
  const rules: PointBuyRules = {
    model: 'cost-table',
    budget: 2,
    minScore: 1,
    maxScore: 3,
    attributeKeys: ['a', 'b'],
    costTable: { '1': 0, '2': 1, '3': 2 },
    modifier: { model: 'table', table: { '1': -2, '2': 0, '3': 5 } },
  }

  it('busca el valor en la tabla', () => {
    expect(getModifier(rules, 1)).toBe(-2)
    expect(getModifier(rules, 3)).toBe(5)
  })

  it('falla con una puntuación fuera de la tabla', () => {
    expect(() => getModifier(rules, 9)).toThrow(RangeError)
  })

  it('respeta presupuesto y límites propios', () => {
    expect(canIncrease(rules, { a: 3, b: 1 }, 'b')).toBe(false)
    expect(canIncrease(rules, { a: 2, b: 1 }, 'b')).toBe(true)
  })
})
