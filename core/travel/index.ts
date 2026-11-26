import { convertDistance } from '../units/index.ts'
import type { DistanceUnit } from '../../types/index.ts'
import type { TravelRules } from '../validation/schemas/system-profile.ts'

export type Pace = 'slow' | 'normal' | 'fast'

// Si un tramo no indica ritmo, usa el del grupo
export type JourneyLeg = { distance: number; unit: DistanceUnit; terrain: string; pace?: Pace }

export type JourneyInput = {
  legs: JourneyLeg[]
  pace: Pace
  hoursPerDay?: number
  partySize: number
}

export type TimelineEntry = {
  day: number
  legIndex: number
  // En la unidad del perfil
  distance: number
  cumulative: number
}

export type JourneyPlan = {
  unit: DistanceUnit
  totalDistance: number
  distancePerDay: number
  fractionalDays: number
  wholeDays: number
  rations: number
  water: number | undefined
  timeline: TimelineEntry[]
}

const EPSILON = 1e-9

function positive(value: number, label: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive finite number, got ${String(value)}`)
  }
}

export function planJourney(rules: TravelRules, input: JourneyInput): JourneyPlan {
  const pace = rules.paces[input.pace]
  if (!pace) throw new RangeError(`Unknown pace: ${String(input.pace)}`)
  const hoursPerDay = input.hoursPerDay ?? rules.hoursPerDay
  positive(hoursPerDay, 'hoursPerDay')
  if (hoursPerDay > 24) throw new RangeError(`hoursPerDay must be at most 24, got ${hoursPerDay}`)
  if (!Number.isInteger(input.partySize) || input.partySize < 0) {
    throw new RangeError(`partySize must be a non-negative integer, got ${String(input.partySize)}`)
  }

  // perDay está definido para rules.hoursPerDay (la tabla SRD redondea perHour*8, p. ej. 2 mph = 18 mi); perHour es informativo
  const perDayFor = (perDay: number) => (perDay * hoursPerDay) / rules.hoursPerDay
  const distancePerDay = perDayFor(pace.perDay)

  const segments = input.legs.map((leg, legIndex) => {
    const terrain = rules.terrains.find((t) => t.id === leg.terrain)
    if (!terrain) throw new RangeError(`Unknown terrain: ${String(leg.terrain)}`)
    const legPace = leg.pace === undefined ? pace : rules.paces[leg.pace]
    if (!legPace) throw new RangeError(`Unknown pace: ${String(leg.pace)}`)
    const distance = convertDistance(leg.distance, leg.unit, rules.unit)
    return { legIndex, distance, days: distance / terrain.multiplier / perDayFor(legPace.perDay) }
  })

  const fractionalDays = segments.reduce((sum, s) => sum + s.days, 0)
  const wholeDays = Math.max(0, Math.ceil(fractionalDays - EPSILON))
  const totalDistance = segments.reduce((sum, s) => sum + s.distance, 0)

  // Reparte cada tramo en los días que ocupa; un día puede contener varios tramos
  const timeline: TimelineEntry[] = []
  let cumulative = 0
  let clock = 0
  for (const seg of segments) {
    if (seg.days <= 0) continue
    let remaining = seg.days
    while (remaining > EPSILON) {
      const day = Math.floor(clock + EPSILON) + 1
      const room = day - clock
      const used = Math.min(room, remaining)
      const isLast = remaining - used <= EPSILON
      const last = timeline[timeline.length - 1]
      const distanceBefore = cumulative
      const portion = isLast ? seg.distance - coveredOf(timeline, seg.legIndex) : (used / seg.days) * seg.distance
      cumulative = distanceBefore + portion
      if (last && last.day === day && last.legIndex === seg.legIndex) {
        last.distance += portion
        last.cumulative = cumulative
      } else {
        timeline.push({ day, legIndex: seg.legIndex, distance: portion, cumulative })
      }
      clock += used
      remaining -= used
      // Evita deriva acumulada al cerrar un día
      if (Math.abs(clock - Math.round(clock)) < EPSILON) clock = Math.round(clock)
    }
  }
  if (timeline.length > 0) timeline[timeline.length - 1]!.cumulative = totalDistance

  return {
    unit: rules.unit,
    totalDistance,
    distancePerDay,
    fractionalDays,
    wholeDays,
    rations: wholeDays * input.partySize * rules.rationsPerCharacterPerDay,
    water: rules.waterPerCharacterPerDay === undefined ? undefined : wholeDays * input.partySize * rules.waterPerCharacterPerDay,
    timeline,
  }
}

function coveredOf(timeline: TimelineEntry[], legIndex: number): number {
  return timeline.filter((e) => e.legIndex === legIndex).reduce((sum, e) => sum + e.distance, 0)
}
