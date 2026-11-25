import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { systemProfileSchema, type LocaleCoverage } from '../validation/index.ts'
import { buildToolRoutes } from './index.ts'
import { TOOLS } from './tools.ts'

const profiles = ['agnostic', 'dnd5e-2014', 'dnd5e-2024'].map((id) =>
  systemProfileSchema.parse(JSON.parse(readFileSync(join(process.cwd(), 'data/systems', `${id}.json`), 'utf8'))),
)

function coverage(esPercent: number): LocaleCoverage[] {
  return [
    { locale: 'en', total: 100, translated: 100, percent: 100, missing: [] },
    { locale: 'es', total: 100, translated: esPercent, percent: esPercent, missing: [] },
  ]
}

describe('buildToolRoutes', () => {
  it('genera solo en para sistemas con bloque pointBuy si es incompleto', () => {
    const routes = buildToolRoutes(profiles, TOOLS, coverage(99))
    expect(routes).toEqual([
      { tool: 'pointBuy', systemId: 'dnd5e-2014', locale: 'en', path: '/dnd5e-2014/point-buy-calculator' },
      { tool: 'pointBuy', systemId: 'dnd5e-2024', locale: 'en', path: '/dnd5e-2024/point-buy-calculator' },
    ])
  })

  it('añade es con cobertura del 100%', () => {
    const routes = buildToolRoutes(profiles, TOOLS, coverage(100))
    expect(routes.map((r) => r.path)).toEqual([
      '/dnd5e-2014/point-buy-calculator',
      '/dnd5e-2024/point-buy-calculator',
      '/es/dnd5e-2014/calculadora-point-buy',
      '/es/dnd5e-2024/calculadora-point-buy',
    ])
  })

  it('no genera rutas para sistemas sin el bloque', () => {
    const routes = buildToolRoutes(profiles, TOOLS, coverage(100))
    expect(routes.some((r) => r.systemId === 'agnostic')).toBe(false)
  })
})
