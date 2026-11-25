import { DISTANCE_UNITS } from '../../types/index.ts'
import type { DistanceUnit } from '../../types/index.ts'

export type Grid = { size: number; unit: DistanceUnit }

// Metros por unidad (factores exactos)
const METERS_PER_UNIT: Record<DistanceUnit, number> = {
  m: 1,
  km: 1000,
  ft: 0.3048,
  mi: 1609.344,
}

function assertUnit(unit: unknown): asserts unit is DistanceUnit {
  if (!DISTANCE_UNITS.includes(unit as DistanceUnit)) throw new RangeError(`Unknown distance unit: ${String(unit)}`)
}

function assertAmount(value: number, label: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative finite number, got ${String(value)}`)
  }
}

function assertGrid(grid: Grid): void {
  assertUnit(grid.unit)
  if (typeof grid.size !== 'number' || !Number.isFinite(grid.size) || grid.size <= 0) {
    throw new RangeError(`Grid size must be a positive finite number, got ${String(grid.size)}`)
  }
}

export function convertDistance(value: number, from: DistanceUnit, to: DistanceUnit): number {
  assertAmount(value, 'Distance')
  assertUnit(from)
  assertUnit(to)
  if (from === to) return value
  return (value * METERS_PER_UNIT[from]) / METERS_PER_UNIT[to]
}

// Distancia en la unidad de la cuadrícula; resultado fraccionario
export function cellsToDistance(cells: number, grid: Grid): number {
  assertAmount(cells, 'Cells')
  assertGrid(grid)
  return cells * grid.size
}

// Celdas (fraccionarias) que ocupa una distancia dada en `unit`
export function distanceToCells(distance: number, unit: DistanceUnit, grid: Grid): number {
  assertAmount(distance, 'Distance')
  assertUnit(unit)
  assertGrid(grid)
  return convertDistance(distance, unit, grid.unit) / grid.size
}
