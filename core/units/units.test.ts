import { describe, expect, it } from 'vitest'
import { DISTANCE_UNITS } from '../../types/index.ts'
import { cellsToDistance, convertDistance, distanceToCells } from './index.ts'

describe('convertDistance', () => {
  it('uses exact factors', () => {
    expect(convertDistance(1, 'mi', 'km')).toBeCloseTo(1.609344, 10)
    expect(convertDistance(1, 'ft', 'm')).toBeCloseTo(0.3048, 10)
    expect(convertDistance(1, 'mi', 'ft')).toBeCloseTo(5280, 8)
    expect(convertDistance(1, 'km', 'm')).toBe(1000)
  })

  it('is identity for the same unit and handles zero', () => {
    expect(convertDistance(7.5, 'ft', 'ft')).toBe(7.5)
    expect(convertDistance(0, 'mi', 'km')).toBe(0)
  })

  describe.each(DISTANCE_UNITS.flatMap((a) => DISTANCE_UNITS.map((b) => [a, b] as const)))('%s <-> %s', (a, b) => {
    it('round-trips', () => {
      expect(convertDistance(convertDistance(123.456, a, b), b, a)).toBeCloseTo(123.456, 9)
    })
  })

  it('throws RangeError on invalid input', () => {
    expect(() => convertDistance(-1, 'mi', 'km')).toThrow(RangeError)
    expect(() => convertDistance(NaN, 'mi', 'km')).toThrow(RangeError)
    expect(() => convertDistance(Infinity, 'mi', 'km')).toThrow(RangeError)
    // @ts-expect-error unknown unit
    expect(() => convertDistance(1, 'yd', 'km')).toThrow(/Unknown distance unit/)
    // @ts-expect-error unknown unit
    expect(() => convertDistance(1, 'mi', 'yd')).toThrow(RangeError)
  })
})

describe('grid helpers', () => {
  const square = { size: 5, unit: 'ft' } as const
  const hex = { size: 6, unit: 'mi' } as const

  it('converts cells to distance', () => {
    expect(cellsToDistance(4, square)).toBe(20)
    expect(cellsToDistance(2.5, hex)).toBe(15)
    expect(convertDistance(cellsToDistance(1, hex), 'mi', 'km')).toBeCloseTo(9.656064, 9)
  })

  it('converts distance to cells across units', () => {
    expect(distanceToCells(30, 'ft', square)).toBe(6)
    expect(distanceToCells(9.656064, 'km', hex)).toBeCloseTo(1, 9)
    expect(distanceToCells(3, 'mi', hex)).toBe(0.5)
    expect(distanceToCells(1, 'm', square)).toBeCloseTo(1 / 0.3048 / 5, 9)
  })

  it('round-trips cells', () => {
    expect(distanceToCells(cellsToDistance(7, hex), 'mi', hex)).toBeCloseTo(7, 9)
  })

  it('throws RangeError on invalid input', () => {
    expect(() => cellsToDistance(-1, square)).toThrow(RangeError)
    expect(() => cellsToDistance(NaN, square)).toThrow(RangeError)
    expect(() => cellsToDistance(1, { size: 0, unit: 'ft' })).toThrow(RangeError)
    // @ts-expect-error unknown unit
    expect(() => cellsToDistance(1, { size: 5, unit: 'yd' })).toThrow(RangeError)
    expect(() => distanceToCells(-1, 'ft', square)).toThrow(RangeError)
    // @ts-expect-error unknown unit
    expect(() => distanceToCells(1, 'yd', square)).toThrow(RangeError)
    expect(() => distanceToCells(1, 'ft', { size: NaN, unit: 'ft' })).toThrow(RangeError)
  })
})
