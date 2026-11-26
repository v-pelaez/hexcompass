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
  ] as const)('ritmo %s cubre %i mi por día', (pace, perDay) => {
    const plan = planJourney(rules(), { legs: [leg(perDay * 2)], pace, partySize: 4 })
    expect(plan.fractionalDays).toBeCloseTo(2)
    expect(plan.wholeDays).toBe(2)
    expect(plan.rations).toBe(8)
    expect(plan.water).toBe(8)
  })

  it('usa los mismos valores SRD en 2024', () => {
    const plan = planJourney(rules('dnd5e-2024.json'), { legs: [leg(24)], pace: 'normal', partySize: 1 })
    expect(plan.fractionalDays).toBeCloseTo(1)
  })

  it('el terreno difícil dobla el tiempo', () => {
    const plan = planJourney(rules(), { legs: [leg(24, 'difficult')], pace: 'normal', partySize: 1 })
    expect(plan.fractionalDays).toBeCloseTo(2)
  })

  it('días enteros = ceil de los fraccionarios', () => {
    const plan = planJourney(rules(), { legs: [leg(30)], pace: 'normal', partySize: 2 })
    expect(plan.fractionalDays).toBeCloseTo(1.25)
    expect(plan.wholeDays).toBe(2)
    expect(plan.rations).toBe(4)
  })

  it('multi-tramo: la línea de tiempo suma la distancia total y un día puede mezclar tramos', () => {
    const plan = planJourney(rules(), { legs: [leg(12), leg(12, 'difficult'), leg(30)], pace: 'normal', partySize: 1 })
    // 0.5 + 1 + 1.25 = 2.75 días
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

  it('convierte tramos en otra unidad a la del perfil', () => {
    const plan = planJourney(rules(), { legs: [leg(24 * 1.609344, 'normal', 'km')], pace: 'normal', partySize: 1 })
    expect(plan.totalDistance).toBeCloseTo(24)
    expect(plan.fractionalDays).toBeCloseTo(1)
    const feet = planJourney(rules(), { legs: [leg(24 * 5280, 'normal', 'ft')], pace: 'normal', partySize: 1 })
    expect(feet.fractionalDays).toBeCloseTo(1)
  })

  it('escala por horas de marcha', () => {
    const srd = planJourney(rules(), { legs: [leg(12)], pace: 'normal', hoursPerDay: 4, partySize: 1 })
    expect(srd.fractionalDays).toBeCloseTo(1)
    const generic = planJourney(rules('agnostic.json'), { legs: [leg(12)], pace: 'normal', hoursPerDay: 4, partySize: 1 })
    expect(generic.fractionalDays).toBeCloseTo(1)
  })

  it('viaje vacío y errores', () => {
    const empty = planJourney(rules(), { legs: [], pace: 'normal', partySize: 3 })
    expect(empty).toMatchObject({ wholeDays: 0, fractionalDays: 0, rations: 0, timeline: [] })
    expect(() => planJourney(rules(), { legs: [leg(1, 'swamp')], pace: 'normal', partySize: 1 })).toThrow(RangeError)
    expect(() => planJourney(rules(), { legs: [leg(1)], pace: 'normal', hoursPerDay: 0, partySize: 1 })).toThrow(RangeError)
  })

  it('omite agua si el perfil no la define', () => {
    const r = { ...rules(), waterPerCharacterPerDay: undefined }
    expect(planJourney(r, { legs: [leg(24)], pace: 'normal', partySize: 1 }).water).toBeUndefined()
  })

  it('cada tramo puede llevar su propio ritmo y, sin él, usa el del grupo', () => {
    // 18 mi lento = 1 día; 30 mi rápido = 1 día; el tramo sin ritmo usa el normal del grupo (24 mi = 1 día)
    const plan = planJourney(rules(), {
      legs: [{ ...leg(18), pace: 'slow' }, { ...leg(30), pace: 'fast' }, leg(24)],
      pace: 'normal',
      partySize: 1,
    })
    expect(plan.fractionalDays).toBeCloseTo(3)
    expect(plan.distancePerDay).toBe(24)
  })

  it('rechaza un ritmo de tramo desconocido', () => {
    const bad = { ...leg(1), pace: 'sprint' as never }
    expect(() => planJourney(rules(), { legs: [bad], pace: 'normal', partySize: 1 })).toThrow(RangeError)
  })
})
