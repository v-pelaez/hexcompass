import { describe, expect, it } from 'vitest'
import { travelStateSchema } from './travelState'

const base = {
  legs: [{ id: 0, distance: -5, unit: 'mi', terrain: 'normal' }],
  nextLegId: 1,
  pace: 'normal',
  hoursPerDay: 30,
  partySize: 2000,
  paces: { slow: 10, normal: 20, fast: 30 },
  multipliers: { normal: 1, difficult: -1 },
  rations: -1,
  water: 1,
}

describe('travelStateSchema', () => {
  it('keeps out-of-range values the page can write (shows them as errors, does not discard them)', () => {
    expect(travelStateSchema.safeParse(base).success).toBe(true)
  })

  it('rejects values that are not finite numbers', () => {
    expect(travelStateSchema.safeParse({ ...base, hoursPerDay: Number.POSITIVE_INFINITY }).success).toBe(false)
  })
})
