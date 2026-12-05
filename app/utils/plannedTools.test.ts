import { describe, expect, it } from 'vitest'
import { plannedTools, toolsFor } from '~/utils/plannedTools'
import { lucideIcons } from '~/utils/icons'

describe('plannedTools', () => {
  it('toolsFor filters by audience and includes those for both', () => {
    expect(toolsFor('all')).toHaveLength(9)
    expect(toolsFor('players')).toHaveLength(4)
    expect(toolsFor('gms')).toHaveLength(8)
  })

  it('every tool has a known icon', () => {
    for (const item of plannedTools) expect(lucideIcons).toHaveProperty(item.icon)
  })
})
