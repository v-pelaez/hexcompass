import { describe, expect, it } from 'vitest'
import { TOOL_CATEGORIES, groupToolsByCategory, plannedTools, toolsFor } from '~/utils/plannedTools'
import { lucideIcons } from '~/utils/icons'
import type { ToolFilterValue } from '~/utils/plannedTools'

describe('plannedTools', () => {
  it('toolsFor filters by audience and includes those for both', () => {
    expect(toolsFor('all')).toHaveLength(9)
    expect(toolsFor('players')).toHaveLength(4)
    expect(toolsFor('gms')).toHaveLength(8)
  })

  it('every tool has a known icon', () => {
    for (const item of plannedTools) expect(lucideIcons).toHaveProperty(item.icon)
  })

  it('every tool has a known category', () => {
    for (const item of plannedTools) expect(TOOL_CATEGORIES).toContain(item.category)
  })
})

describe('groupToolsByCategory', () => {
  const idsByCategory = (filter: ToolFilterValue) =>
    groupToolsByCategory(toolsFor(filter)).map(group => [group.category, group.tools.map(item => item.id)])

  it('returns every category in display order, keeping the input order', () => {
    expect(idsByCategory('all')).toEqual([
      ['live', ['diceRoller', 'scaleConverter', 'initiativeConditions', 'progressClocks']],
      ['prep', ['prices', 'encounterDifficulty', 'travelSupplies', 'tableGenerators']],
      ['character', ['pointBuy']],
    ])
  })

  it('only holds the tools of the audience filter', () => {
    expect(idsByCategory('players')).toEqual([
      ['live', ['diceRoller', 'scaleConverter']],
      ['prep', ['prices']],
      ['character', ['pointBuy']],
    ])
  })

  it('leaves out empty categories', () => {
    expect(idsByCategory('gms')).toEqual([
      ['live', ['diceRoller', 'scaleConverter', 'initiativeConditions', 'progressClocks']],
      ['prep', ['prices', 'encounterDifficulty', 'travelSupplies', 'tableGenerators']],
    ])
  })
})
