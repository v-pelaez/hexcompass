import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { systemProfileSchema } from '../validation/index.ts'
import { planJourney } from './index.ts'

function rules(file = 'dnd5e-2014.json') {
  const profile = systemProfileSchema.parse(JSON.parse(readFileSync(join(process.cwd(), 'data/systems', file), 'utf8')))
  return profile.travel!
}

const leg = (distance: number, terrain = 'normal', unit: 'mi' | 'km' | 'ft' | 'm' = 'mi') => ({ distance, unit, terrain })

describe('planJourney', () => {
  it.each([
    ['slow', 18],
    ['normal', 24],
    ['fast', 30],
  ] as const)('%s pace covers %i mi per day', (pace, perDay) => {
    const plan = planJourney(rules(), { legs: [leg(perDay * 2)], pace, partySize: 4 })
    expect(plan.fractionalDays).toBeCloseTo(2)
    expect(plan.wholeDays).toBe(2)
    expect(plan.rations).toBe(8)
    expect(plan.water).toBe(8)
  })

  it('uses the same SRD values in 2024', () => {
    const plan = planJourney(rules('dnd5e-2024.json'), { legs: [leg(24)], pace: 'normal', partySize: 1 })
    expect(plan.fractionalDays).toBeCloseTo(1)
  })

  it('difficult terrain doubles the time', () => {
    const plan = planJourney(rules(), { legs: [leg(24, 'difficult')], pace: 'normal', partySize: 1 })
    expect(plan.fractionalDays).toBeCloseTo(2)
  })

  it('whole days = ceil of the fractional ones', () => {
    const plan = planJourney(rules(), { legs: [leg(30)], pace: 'normal', partySize: 2 })
    expect(plan.fractionalDays).toBeCloseTo(1.25)
    expect(plan.wholeDays).toBe(2)
    expect(plan.rations).toBe(4)
  })

  it('multi-leg: the timeline adds up to the total distance and one day can mix legs', () => {
    const plan = planJourney(rules(), { legs: [leg(12), leg(12, 'difficult'), leg(30)], pace: 'normal', partySize: 1 })
    // 0.5 + 1 + 1.25 = 2.75 days
    expect(plan.fractionalDays).toBeCloseTo(2.75)
    expect(plan.wholeDays).toBe(3)
    expect(plan.totalDistance).toBeCloseTo(54)
    const sum = plan.timeline.reduce((s, e) => s + e.distance, 0)
    expect(sum).toBeCloseTo(54)
    expect(plan.timeline.at(-1)!.cumulative).toBeCloseTo(54)
    expect(plan.timeline[0]).toMatchObject({ day: 1, legIndex: 0 })
    expect(plan.timeline.filter((e) => e.day === 1).map((e) => e.legIndex)).toEqual([0, 1])
    expect(Math.max(...plan.timeline.map((e) => e.day))).toBe(3)
  })

  it('converts legs in another unit to the profile unit', () => {
    const plan = planJourney(rules(), { legs: [leg(24 * 1.609344, 'normal', 'km')], pace: 'normal', partySize: 1 })
    expect(plan.totalDistance).toBeCloseTo(24)
    expect(plan.fractionalDays).toBeCloseTo(1)
    const feet = planJourney(rules(), { legs: [leg(24 * 5280, 'normal', 'ft')], pace: 'normal', partySize: 1 })
    expect(feet.fractionalDays).toBeCloseTo(1)
  })

  it('scales with hours of marching', () => {
    const srd = planJourney(rules(), { legs: [leg(12)], pace: 'normal', hoursPerDay: 4, partySize: 1 })
    expect(srd.fractionalDays).toBeCloseTo(1)
    const generic = planJourney(rules('agnostic.json'), { legs: [leg(12)], pace: 'normal', hoursPerDay: 4, partySize: 1 })
    expect(generic.fractionalDays).toBeCloseTo(1)
  })

  it('empty journey and errors', () => {
    const empty = planJourney(rules(), { legs: [], pace: 'normal', partySize: 3 })
    expect(empty).toMatchObject({ wholeDays: 0, fractionalDays: 0, rations: 0, timeline: [] })
    expect(() => planJourney(rules(), { legs: [leg(1, 'swamp')], pace: 'normal', partySize: 1 })).toThrow(RangeError)
    expect(() => planJourney(rules(), { legs: [leg(1)], pace: 'normal', hoursPerDay: 0, partySize: 1 })).toThrow(RangeError)
  })

  it('omits water if the profile does not define it', () => {
    const r = { ...rules(), waterPerCharacterPerDay: undefined }
    expect(planJourney(r, { legs: [leg(24)], pace: 'normal', partySize: 1 }).water).toBeUndefined()
  })

  it('each leg can have its own pace and, without it, uses the group one', () => {
    // 18 mi slow = 1 day; 30 mi fast = 1 day; the leg without a pace uses the group's normal one (24 mi = 1 day)
    const plan = planJourney(rules(), {
      legs: [{ ...leg(18), pace: 'slow' }, { ...leg(30), pace: 'fast' }, leg(24)],
      pace: 'normal',
      partySize: 1,
    })
    expect(plan.fractionalDays).toBeCloseTo(3)
    expect(plan.distancePerDay).toBe(24)
  })

  it('rejects an unknown leg pace', () => {
    const bad = { ...leg(1), pace: 'sprint' as never }
    expect(() => planJourney(rules(), { legs: [bad], pace: 'normal', partySize: 1 })).toThrow(RangeError)
  })
})
