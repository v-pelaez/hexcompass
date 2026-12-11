import { describe, expect, it } from 'vitest'
import { toolForPath } from './toolRoute'

const idFor = (path: string) => toolForPath(path)?.id

describe('toolForPath', () => {
  it('matches standalone tools in both languages', () => {
    expect(idFor('/dice-roller')).toBe('diceRoller')
    expect(idFor('/es/tirador-de-dados')).toBe('diceRoller')
  })

  it('matches profile tools under any system', () => {
    expect(idFor('/5e-2024/point-buy-calculator')).toBe('pointBuy')
    expect(idFor('/agnostic/travel-calculator')).toBe('travelSupplies')
    expect(idFor('/es/5e-2014/dificultad-de-encuentro')).toBe('encounterDifficulty')
  })

  it('ignores trailing slashes, query and hash', () => {
    expect(idFor('/dice-roller/')).toBe('diceRoller')
    expect(idFor('/es/5e-2024/calculadora-point-buy/?a=1#top')).toBe('pointBuy')
    expect(idFor('/progress-clocks#list')).toBe('progressClocks')
  })

  it('returns undefined for other paths', () => {
    const paths = [
      '/', '/es', '/es/', '/about',
      // Slug of the other language
      '/es/dice-roller', '/tirador-de-dados',
      // Profile tool without a system, with an unknown one, and standalone tool under one
      '/point-buy-calculator', '/unknown/point-buy-calculator', '/5e-2024/dice-roller',
      '/5e-2024/point-buy-calculator/extra',
    ]
    for (const path of paths) expect(toolForPath(path), path).toBeUndefined()
  })
})
