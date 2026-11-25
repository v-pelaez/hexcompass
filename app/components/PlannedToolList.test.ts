import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import PlannedToolList from './PlannedToolList.vue'
import { plannedToolPath, plannedTools, type PlannedTool } from '~/utils/plannedTools'

const base = plannedTools.find(item => item.id === 'diceRoller') as PlannedTool
const soon = plannedTools.find(item => item.id === 'progressClocks') as PlannedTool

describe('PlannedToolList', () => {
  it('enlaza las herramientas disponibles y marca el resto como Soon', async () => {
    const wrapper = await mountSuspended(PlannedToolList, { props: { tools: [{ ...base, available: true }, { ...soon, available: false }] } })
    const available = wrapper.get('[data-tool="diceRoller"]')
    expect(available.find('a').attributes('href')).toContain('/dice-roller')
    expect(available.find('[data-testid="soon-chip"]').exists()).toBe(false)
    const planned = wrapper.get('[data-tool="progressClocks"]')
    expect(planned.find('a').exists()).toBe(false)
    expect(planned.get('[data-testid="soon-chip"]').text()).toBe('Soon')
  })

  it('construye rutas por idioma, con sistema para las de perfil', () => {
    const pointBuy = plannedTools.find(item => item.id === 'pointBuy') as PlannedTool
    expect(plannedToolPath(pointBuy, 'en')).toBe('/dnd5e-2024/point-buy-calculator')
    expect(plannedToolPath(pointBuy, 'es')).toBe('/es/dnd5e-2024/calculadora-point-buy')
    expect(plannedToolPath(base, 'es')).toBe('/es/tirador-de-dados')
  })
})
