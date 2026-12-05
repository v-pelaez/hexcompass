import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { evaluateEncounter, xpOfCr, type EncounterRules } from './index.ts'

const load = (id: string) => (JSON.parse(readFileSync(new URL(`../../data/systems/${id}.json`, import.meta.url), 'utf8')) as { encounter: EncounterRules }).encounter
const r2014 = load('5e-2014')
const r2024 = load('5e-2024')
const table2014 = (r2014 as Extract<EncounterRules, { model: 'xp-thresholds-multiplier' }>).thresholdsByLevel
const budget2024 = (r2024 as Extract<EncounterRules, { model: 'xp-budget-per-character' }>).budgetByLevel
const thresholdOf = (result: ReturnType<typeof evaluateEncounter>, id: string) => result.thresholds.find((t) => t.id === id)?.value

describe('2014 thresholds and multiplier', () => {
  it('four 1st-level characters: 100/200/300/400 (SRD 5.1 / DMG)', () => {
    const result = evaluateEncounter(r2014, [{ level: 1, count: 4 }], [{ cr: '1/4', count: 1 }])
    expect(result.thresholds.map((t) => t.value)).toEqual([100, 200, 300, 400])
  })

  it('derives party thresholds from the data table', () => {
    const result = evaluateEncounter(r2014, [{ level: 3, count: 2 }, { level: 5, count: 2 }], [{ cr: '1', count: 1 }])
    expect(thresholdOf(result, 'hard')).toBe(2 * table2014['3']!.hard! + 2 * table2014['5']!.hard!)
  })

  it('four level-5 characters vs four ogres (CR 2): 1800 XP x2 = 3600, hard', () => {
    const result = evaluateEncounter(r2014, [{ level: 5, count: 4 }], [{ cr: '2', count: 4 }])
    expect(result.totalXp).toBe(1800)
    expect(result.multiplier).toBe(2)
    expect(result.adjustedXp).toBe(3600)
    expect(result.band).toBe('hard')
    expect(result.next).toEqual({ id: 'deadly', xpNeeded: 4400 - 3600 })
  })

  it('applies the group multiplier ranges', () => {
    const party = [{ level: 10, count: 4 }]
    const mult = (count: number) => evaluateEncounter(r2014, party, [{ cr: '1/8', count }]).multiplier
    expect([1, 2, 3, 6, 7, 10, 11, 14, 15, 30].map(mult)).toEqual([1, 1.5, 2, 2, 2.5, 2.5, 3, 3, 4, 4])
  })

  it('small party (<3) moves the multiplier one step up', () => {
    const result = evaluateEncounter(r2014, [{ level: 1, count: 2 }], [{ cr: '1/4', count: 2 }])
    expect(result.multiplier).toBe(2)
    expect(result.adjustedXp).toBe(200)
  })

  it('large party (>=6) moves it one step down, down to 0.5 for a single enemy', () => {
    const party = [{ level: 1, count: 6 }]
    expect(evaluateEncounter(r2014, party, [{ cr: '1', count: 1 }]).multiplier).toBe(0.5)
    expect(evaluateEncounter(r2014, party, [{ cr: '1/4', count: 3 }]).multiplier).toBe(1.5)
  })

  it('clamps at the top of the ladder', () => {
    expect(evaluateEncounter(r2014, [{ level: 1, count: 1 }], [{ cr: '0', count: 20 }]).multiplier).toBe(5)
  })

  it('custom XP overrides CR and mixes with CR entries', () => {
    const result = evaluateEncounter(r2014, [{ level: 1, count: 4 }], [{ cr: '1', xp: 300, count: 1 }, { cr: '1/2', count: 2 }])
    expect(result.totalXp).toBe(500)
    expect(result.multiplier).toBe(2)
  })
})

describe('2024 budgets', () => {
  it('four level-5 characters: low 2000, moderate 3000, high 4400 (derived from data)', () => {
    const result = evaluateEncounter(r2024, [{ level: 5, count: 4 }], [{ cr: '5', count: 1 }])
    expect(result.thresholds.map((t) => t.value)).toEqual([4 * budget2024['5']!.low!, 4 * budget2024['5']!.moderate!, 4 * budget2024['5']!.high!])
    expect(result.thresholds.map((t) => t.value)).toEqual([2000, 3000, 4400])
  })

  it('adjusted XP equals total XP, with no group multiplier', () => {
    const result = evaluateEncounter(r2024, [{ level: 5, count: 4 }], [{ cr: '2', count: 4 }])
    expect(result.totalXp).toBe(1800)
    expect(result.adjustedXp).toBe(1800)
    expect(result.multiplier).toBe(1)
    expect(result.belowLowest).toBe(true)
    expect(result.band).toBeNull()
    expect(result.next).toEqual({ id: 'low', xpNeeded: 200 })
  })

  it('reaches moderate and reports XP to high', () => {
    const result = evaluateEncounter(r2024, [{ level: 5, count: 4 }], [{ cr: '5', count: 2 }])
    expect(result.adjustedXp).toBe(3600)
    expect(result.band).toBe('moderate')
    expect(result.next).toEqual({ id: 'high', xpNeeded: 800 })
  })
})

describe('edge cases', () => {
  it('empty party returns a defined none result', () => {
    for (const rules of [r2014, r2024]) {
      const result = evaluateEncounter(rules, [], [{ cr: '1', count: 2 }])
      expect(result.status).toBe('none')
      expect(result.band).toBeNull()
      expect(result.next).toBeNull()
      expect(result.thresholds.every((t) => t.value === 0)).toBe(true)
    }
  })

  it('no enemies returns none but keeps party thresholds', () => {
    const result = evaluateEncounter(r2014, [{ level: 1, count: 4 }], [])
    expect(result.status).toBe('none')
    expect(result.totalXp).toBe(0)
    expect(thresholdOf(result, 'deadly')).toBe(400)
    expect(evaluateEncounter(r2014, [{ level: 1, count: 4 }], [{ cr: '1', count: 0 }]).status).toBe('none')
  })

  it('ignores unknown CRs', () => {
    expect(evaluateEncounter(r2014, [{ level: 1, count: 4 }], [{ cr: '99', count: 1 }]).status).toBe('none')
  })

  it('below the lowest band', () => {
    const result = evaluateEncounter(r2014, [{ level: 5, count: 4 }], [{ cr: '1/8', count: 1 }])
    expect(result.status).toBe('evaluated')
    expect(result.belowLowest).toBe(true)
    expect(result.band).toBeNull()
    expect(result.next).toEqual({ id: 'easy', xpNeeded: 1000 - 25 })
  })

  it('above the highest band', () => {
    const result = evaluateEncounter(r2014, [{ level: 1, count: 4 }], [{ cr: '10', count: 1 }])
    expect(result.band).toBe('deadly')
    expect(result.aboveHighest).toBe(true)
    expect(result.next).toBeNull()
    const result24 = evaluateEncounter(r2024, [{ level: 1, count: 4 }], [{ cr: '10', count: 1 }])
    expect(result24.band).toBe('high')
    expect(result24.aboveHighest).toBe(true)
  })

  it('exactly on the top band is not "above"', () => {
    const result = evaluateEncounter(r2024, [{ level: 1, count: 1 }], [{ xp: 100, count: 1 }])
    expect(result.band).toBe('high')
    expect(result.aboveHighest).toBe(false)
  })

  it('clamps out-of-range levels', () => {
    const result = evaluateEncounter(r2024, [{ level: 99, count: 1 }, { level: 0, count: 1 }], [{ cr: '1', count: 1 }])
    expect(thresholdOf(result, 'low')).toBe(budget2024['20']!.low! + budget2024['1']!.low!)
  })
})

describe('CR lookup', () => {
  it.each(['toString', 'valueOf', '99'])('a CR the profile does not list ("%s") adds no XP', (cr) => {
    expect(xpOfCr(r2014.xpByCr, cr)).toBeUndefined()
    const result = evaluateEncounter(r2014, [{ level: 1, count: 4 }], [{ cr, count: 2 }, { cr: '1', count: 1 }])
    expect(result.totalXp).toBe(r2014.xpByCr['1'])
  })
})
