import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ToolMenuList from './ToolMenuList.vue'
import { plannedToolPath, plannedTools, type PlannedTool } from '~/utils/plannedTools'

describe('ToolMenuList', () => {
  it('lista las 9 herramientas con icono, enlace y badge de audiencia', async () => {
    const wrapper = await mountSuspended(ToolMenuList)
    const items = wrapper.findAll('li[data-tool]')
    expect(items).toHaveLength(9)
    for (const item of items) {
      expect(item.find('a').exists()).toBe(true)
      expect(item.find('svg').exists()).toBe(true)
      expect(item.find('[data-audience]').exists()).toBe(true)
    }
  })

  it('los chips filtran la lista', async () => {
    const wrapper = await mountSuspended(ToolMenuList)
    await wrapper.get('[data-filter="players"]').trigger('click')
    const ids = wrapper.findAll('li[data-tool]').map(item => item.attributes('data-tool'))
    expect(ids).toContain('pointBuy')
    expect(ids).toContain('diceRoller')
    expect(ids).not.toContain('encounterDifficulty')
    await wrapper.get('[data-filter="all"]').trigger('click')
    expect(wrapper.findAll('li[data-tool]')).toHaveLength(9)
  })

  it('construye rutas por idioma, con sistema para las de perfil', () => {
    const pointBuy = plannedTools.find(item => item.id === 'pointBuy') as PlannedTool
    const dice = plannedTools.find(item => item.id === 'diceRoller') as PlannedTool
    expect(plannedToolPath(pointBuy, 'en')).toBe('/dnd5e-2024/point-buy-calculator')
    expect(plannedToolPath(pointBuy, 'es')).toBe('/es/dnd5e-2024/calculadora-point-buy')
    expect(plannedToolPath(dice, 'es')).toBe('/es/tirador-de-dados')
  })
})
