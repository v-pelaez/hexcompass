import { describe, expect, it } from 'vitest'
import { plannedTools, toolsFor } from '~/utils/plannedTools'
import { lucideIcons } from '~/utils/icons'

describe('plannedTools', () => {
  it('toolsFor filtra por audiencia e incluye las de ambas', () => {
    expect(toolsFor('all')).toHaveLength(9)
    expect(toolsFor('players')).toHaveLength(4)
    expect(toolsFor('gms')).toHaveLength(8)
  })

  it('cada herramienta tiene un icono conocido', () => {
    for (const item of plannedTools) expect(lucideIcons).toHaveProperty(item.icon)
  })
})
