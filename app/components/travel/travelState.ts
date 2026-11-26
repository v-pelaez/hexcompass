import { z } from 'zod'
import { DISTANCE_UNITS } from '~~/types'
import type { JourneyInput, Pace } from '~~/core/travel'
import type { TravelRules } from '~~/core/validation/schemas/system-profile'

export const PACES = ['slow', 'normal', 'fast'] as const

const legSchema = z.object({
  id: z.number().int().nonnegative(),
  distance: z.number().finite(),
  unit: z.enum(DISTANCE_UNITS),
  terrain: z.string(),
  // Ritmo propio del tramo; sin él se usa el del grupo (los guardados antiguos no lo tienen)
  pace: z.enum(PACES).optional(),
})

// El esquema acepta cualquier número finito que la interfaz pueda escribir: los valores fuera de rango
// se muestran como error en la página (y el motor usa los valores del perfil), pero no se descartan al recargar
const finite = z.number().finite()

export const travelStateSchema = z.object({
  legs: z.array(legSchema).max(50),
  nextLegId: z.number().int().nonnegative(),
  pace: z.enum(PACES),
  hoursPerDay: finite,
  partySize: z.number().int().nonnegative(),
  // Reglas editables (solo se aplican en el perfil agnóstico)
  paces: z.object({ slow: finite, normal: finite, fast: finite }),
  multipliers: z.record(z.string(), finite),
  rations: finite,
  water: finite,
})

export type TravelState = z.infer<typeof travelStateSchema>

export function defaultTravelState(rules: TravelRules): TravelState {
  return {
    legs: [{ id: 0, distance: 0, unit: rules.unit, terrain: 'normal' }],
    nextLegId: 1,
    pace: 'normal',
    hoursPerDay: rules.hoursPerDay,
    partySize: 4,
    paces: { slow: rules.paces.slow.perDay, normal: rules.paces.normal.perDay, fast: rules.paces.fast.perDay },
    multipliers: Object.fromEntries(rules.terrains.map(terrain => [terrain.id, terrain.multiplier])),
    rations: rules.rationsPerCharacterPerDay,
    water: rules.waterPerCharacterPerDay ?? 0,
  }
}

// Reglas efectivas: las del perfil, o con los valores editados si el perfil es editable.
// Un valor no válido (<= 0) cae al del perfil y se reporta en `invalid`.
export function effectiveRules(base: TravelRules, state: TravelState, editable: boolean): { rules: TravelRules, invalid: string[] } {
  if (!editable) return { rules: base, invalid: [] }
  const invalid: string[] = []
  const positive = (key: string, value: number, fallback: number) => {
    if (Number.isFinite(value) && value > 0) return value
    invalid.push(key)
    return fallback
  }
  const rules: TravelRules = {
    ...base,
    paces: {
      slow: { ...base.paces.slow, perDay: positive('pace-slow', state.paces.slow, base.paces.slow.perDay) },
      normal: { ...base.paces.normal, perDay: positive('pace-normal', state.paces.normal, base.paces.normal.perDay) },
      fast: { ...base.paces.fast, perDay: positive('pace-fast', state.paces.fast, base.paces.fast.perDay) },
    },
    terrains: base.terrains.map(terrain => ({
      ...terrain,
      multiplier: positive(`terrain-${terrain.id}`, state.multipliers[terrain.id] ?? terrain.multiplier, terrain.multiplier),
    })),
    rationsPerCharacterPerDay: Number.isFinite(state.rations) && state.rations >= 0 ? state.rations : base.rationsPerCharacterPerDay,
    waterPerCharacterPerDay: base.waterPerCharacterPerDay === undefined
      ? undefined
      : (Number.isFinite(state.water) && state.water >= 0 ? state.water : base.waterPerCharacterPerDay),
  }
  return { rules, invalid }
}

export function toJourneyInput(state: TravelState, rules: TravelRules): JourneyInput {
  // Un terreno desconocido (archivo importado de otro perfil) vuelve a "normal"
  const known = new Set(rules.terrains.map(terrain => terrain.id))
  return {
    legs: state.legs.map(leg => ({ distance: leg.distance, unit: leg.unit, terrain: known.has(leg.terrain) ? leg.terrain : 'normal', pace: leg.pace })),
    pace: state.pace as Pace,
    hoursPerDay: state.hoursPerDay,
    partySize: state.partySize,
  }
}
