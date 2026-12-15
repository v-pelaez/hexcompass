import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { pricingSchema, type PricingGroup } from '../validation/schemas/pricing.ts'
import { lucideIcons } from '../../app/utils/icons.ts'
import { quote } from './index.ts'

const file = pricingSchema.parse(JSON.parse(readFileSync(new URL('../../data/pricing/standard.json', import.meta.url), 'utf8')))
const groups = file.groups

describe('quote', () => {
  it('uses default options when nothing is selected', () => {
    const result = quote({ base: 20 }, groups, {})
    expect(result.buy).toBe(20)
    expect(result.sell).toBe(10)
  })

  it('prices a 20 gp sword in a hamlet, scarce, at war', () => {
    const result = quote({ base: 20 }, groups, { 'settlement-size': 'hamlet', scarcity: 'scarce', 'at-war': true })
    // buy: 20 x 1.2 x 1.5 x 1.3 = 46.8 ; sell: 20 x 0.5 x 0.8 x 1.25 x 1.15 = 11.5
    expect(result.buy).toBe(46.8)
    expect(result.buy).toBeGreaterThan(20)
    expect(result.sell).toBe(11.5)
    const ids = result.breakdown.map((entry) => entry.optionId)
    expect(ids).toContain('hamlet')
    expect(ids).toContain('scarce')
    expect(ids).toContain('at-war')
    const buyProduct = result.breakdown.reduce((acc, e) => acc * e.buyMultiplier, 1)
    const sellProduct = result.breakdown.reduce((acc, e) => acc * e.sellMultiplier, 1)
    expect(result.buy).toBeCloseTo(20 * buyProduct, 2)
    expect(result.sell).toBeCloseTo(20 * 0.5 * sellProduct, 2)
  })

  it('does not list toggles that are off', () => {
    const result = quote({ base: 10 }, groups, { 'at-war': false })
    expect(result.breakdown.some((entry) => entry.groupId === 'at-war')).toBe(false)
  })

  it('rounds to the step', () => {
    const rounded = quote({ base: 7, step: 0.5 }, groups, { scarcity: 'uncommon' })
    expect(rounded.buy).toBe(9) // 8.75 -> 9
    expect(rounded.sell).toBe(4) // 3.85 -> 4
    expect(quote({ base: 7, step: 1 }, groups, {}).sell).toBe(4) // 3.5 -> 4
  })

  it('applies a custom sell ratio', () => {
    expect(quote({ base: 100, sellRatio: 0.25 }, groups, {}).sell).toBe(25)
  })

  it('rejects unknown groups, options and bad inputs', () => {
    expect(() => quote({ base: 1 }, groups, { nope: 'x' })).toThrow(/Unknown pricing group/)
    expect(() => quote({ base: 1 }, groups, { scarcity: 'nope' })).toThrow(/Unknown option/)
    expect(() => quote({ base: 1 }, groups, { scarcity: true })).toThrow(RangeError)
    expect(() => quote({ base: -1 }, groups, {})).toThrow(RangeError)
    expect(() => quote({ base: 1, step: 0 }, groups, {})).toThrow(RangeError)
  })
})

describe('pricing schema', () => {
  const bad = (group: Partial<PricingGroup>) =>
    pricingSchema.safeParse({ id: 'x', names: { en: 'X' }, groups: [{ id: 'g', names: { en: 'G' }, kind: 'single', options: [{ id: 'a', names: { en: 'A' }, buyMultiplier: 1, sellMultiplier: 1 }], ...group }] })

  it('requires a default for single groups', () => {
    expect(bad({}).success).toBe(false)
    expect(bad({ default: 'a' }).success).toBe(true)
    expect(bad({ default: 'zzz' }).success).toBe(false)
  })

  it('accepts an optional icon name and rejects a malformed one', () => {
    expect(bad({ default: 'a', icon: 'castle' }).success).toBe(true)
    expect(bad({ default: 'a', icon: 'Not An Icon' }).success).toBe(false)
  })

  it('rejects non-positive multipliers', () => {
    const options = [{ id: 'a', names: { en: 'A' }, buyMultiplier: 0, sellMultiplier: 1 }]
    expect(bad({ default: 'a', options }).success).toBe(false)
  })
})

describe('standard pricing data', () => {
  it('uses only icons that exist in the app icon set', () => {
    for (const group of file.groups) {
      if (group.icon !== undefined) expect(Object.keys(lucideIcons), group.id).toContain(group.icon)
    }
  })
})
