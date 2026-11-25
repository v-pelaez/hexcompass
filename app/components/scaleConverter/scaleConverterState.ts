import { z } from 'zod'
import { DISTANCE_UNITS } from '~~/types'
import type { DistanceUnit } from '~~/types'

export const UNITS = DISTANCE_UNITS as readonly DistanceUnit[]

export const GRID_PRESETS = [
  { id: 'ft5', size: '5', unit: 'ft' },
  { id: 'm15', size: '1.5', unit: 'm' },
  { id: 'mi6', size: '6', unit: 'mi' },
  { id: 'mi1', size: '1', unit: 'mi' },
] as const

const unitSchema = z.enum(DISTANCE_UNITS as unknown as [DistanceUnit, ...DistanceUnit[]])

// Los campos numéricos se guardan como texto para poder mostrar el error mientras se escribe
export const scaleStateSchema = z.object({
  value: z.string(),
  unit: unitSchema,
  preset: z.string(),
  gridSize: z.string(),
  gridUnit: unitSchema,
  cells: z.string(),
  distance: z.string(),
  distanceUnit: unitSchema,
})

export type ScaleState = z.infer<typeof scaleStateSchema>

export const defaultScaleState = (): ScaleState => ({
  value: '30', unit: 'ft', preset: 'ft5', gridSize: '5', gridUnit: 'ft', cells: '6', distance: '30', distanceUnit: 'ft',
})

// Parsea un número decimal no negativo; undefined si no es válido
export function parseAmount(text: string): number | undefined {
  const trimmed = text.trim().replace(',', '.')
  if (!/^\d*\.?\d+$|^\d+\.$/.test(trimmed)) return undefined
  return Number(trimmed)
}
