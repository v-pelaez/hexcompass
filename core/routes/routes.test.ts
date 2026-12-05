import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { systemProfileSchema, type LocaleCoverage } from '../validation/index.ts'
import { buildStandaloneRoutes, buildToolRoutes } from './index.ts'
import { STANDALONE_TOOLS, TOOLS } from './tools.ts'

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
  it('generates only en for systems with a pointBuy block when coverage is incomplete', () => {
    const routes = buildToolRoutes(profiles, TOOLS, coverage(99)).filter((r) => r.tool === 'pointBuy')
    expect(routes).toEqual([
      { tool: 'pointBuy', systemId: 'agnostic', locale: 'en', path: '/agnostic/point-buy-calculator' },
      { tool: 'pointBuy', systemId: 'dnd5e-2014', locale: 'en', path: '/dnd5e-2014/point-buy-calculator' },
      { tool: 'pointBuy', systemId: 'dnd5e-2024', locale: 'en', path: '/dnd5e-2024/point-buy-calculator' },
    ])
  })

  it('adds es with 100% coverage', () => {
    const routes = buildToolRoutes(profiles, TOOLS, coverage(100)).filter((r) => r.tool === 'pointBuy')
    expect(routes.map((r) => r.path)).toEqual([
      '/agnostic/point-buy-calculator',
      '/dnd5e-2014/point-buy-calculator',
      '/dnd5e-2024/point-buy-calculator',
      '/es/agnostic/calculadora-point-buy',
      '/es/dnd5e-2014/calculadora-point-buy',
      '/es/dnd5e-2024/calculadora-point-buy',
    ])
  })

  it('generates no routes for systems without the block', () => {
    const routes = buildToolRoutes(profiles, TOOLS, coverage(100))
    expect(routes.some((r) => r.tool === 'encounter' && r.systemId === 'agnostic')).toBe(false)
    expect(routes.some((r) => r.tool === 'travel' && r.systemId === 'agnostic')).toBe(true)
  })
})

describe('buildStandaloneRoutes', () => {
  it('only en with incomplete coverage', () => {
    const routes = buildStandaloneRoutes(STANDALONE_TOOLS, coverage(99))
    expect(routes).toHaveLength(STANDALONE_TOOLS.length)
    expect(routes.every((r) => r.locale === 'en' && r.path.startsWith('/') && !r.path.startsWith('/es'))).toBe(true)
    expect(routes.find((r) => r.tool === 'dice')?.path).toBe('/dice-roller')
  })

  it('adds es with prefix and localized slug with 100% coverage', () => {
    const routes = buildStandaloneRoutes(STANDALONE_TOOLS, coverage(100))
    expect(routes).toHaveLength(STANDALONE_TOOLS.length * 2)
    expect(routes.find((r) => r.tool === 'dice' && r.locale === 'es')?.path).toBe('/es/tirador-de-dados')
  })

  it('slugs are unique per language and do not clash with profile tools', () => {
    for (const locale of ['en', 'es'] as const) {
      const slugs = [...STANDALONE_TOOLS, ...TOOLS].map((tool) => tool.slugs[locale])
      expect(new Set(slugs).size).toBe(slugs.length)
    }
  })
})
