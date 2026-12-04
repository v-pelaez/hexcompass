import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import GeneratorsPanel from './GeneratorsPanel.vue'
import { generators, recipes } from '~/utils/generatorData'

const mountPanel = (locale: 'en' | 'es' = 'en') =>
  mountSuspended(GeneratorsPanel, { route: locale === 'es' ? '/es/generadores-de-tablas' : '/table-generators' })
const spanish = (text: { en: string, es?: string }) => text.es ?? text.en
const recipeTexts = (recipeId: string, fieldId: string) => {
  const recipe = recipes.find(item => item.id === recipeId)!
  const generator = generators.find(item => item.id === recipe.fields.find(field => field.id === fieldId)!.generatorId)!
  return generator.entries.map(entry => spanish(entry.text))
}

describe('GeneratorsPanel', () => {
  beforeEach(() => window.localStorage.clear())

  it('muestra el candado abierto si el campo no está bloqueado y cerrado si lo está', async () => {
    const wrapper = await mountPanel()
    await wrapper.get('[data-testid="recipe"]').setValue('tavern')
    await wrapper.get('[data-testid="roll"]').trigger('click')
    const lock = wrapper.get('[data-testid="lock-name"]')
    expect(lock.find('svg').classes()).toContain('lucide-lock-open')
    await lock.trigger('click')
    expect(lock.attributes('aria-pressed')).toBe('true')
    expect(lock.find('svg').classes()).toContain('lucide-lock')
    expect(lock.find('svg').classes()).not.toContain('lucide-lock-open')
    await lock.trigger('click')
    expect(lock.find('svg').classes()).toContain('lucide-lock-open')
  })

  it('las etiquetas se muestran con su nombre traducido, no con el id', async () => {
    const label = (wrapper: Awaited<ReturnType<typeof mountPanel>>) =>
      wrapper.get('[data-testid="tag-travel"]').element.closest('label')!.textContent!.trim()
    expect(label(await mountPanel())).toBe('Travel')
    expect(label(await mountPanel('es'))).toBe('Viajes')
  })

  it('en español la receta, la lista suelta y el texto copiado salen en español', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const wrapper = await mountPanel('es')
    await wrapper.get('[data-testid="recipe"]').setValue('npc')
    await wrapper.get('[data-testid="roll"]').trigger('click')
    const rows = wrapper.findAll('[data-testid="field-row"]')
    expect(rows.map(row => row.get('.text-muted').text())).toEqual(['Nombre', 'Oficio', 'Rasgo', 'Manía'])
    const values = rows.map(row => row.get('[data-testid="field-value"]').text())
    expect(values[1]).toBeOneOf(recipeTexts('npc', 'occupation'))
    expect(values[2]).toBeOneOf(recipeTexts('npc', 'trait'))
    expect(values[3]).toBeOneOf(recipeTexts('npc', 'quirk'))
    await wrapper.get('[data-testid="copy"]').trigger('click')
    expect(writeText.mock.calls[0]![0]).toBe(['PNJ', ...['Nombre', 'Oficio', 'Rasgo', 'Manía'].map((label, i) => `${label}: ${values[i]}`)].join('\n'))

    await wrapper.get('[data-testid="tab-list"]').trigger('click')
    await wrapper.get('[data-testid="list"]').setValue('rumours')
    await wrapper.get('[data-testid="roll-single"]').trigger('click')
    const rumours = generators.find(item => item.id === 'rumours')!.entries.map(entry => spanish(entry.text))
    expect(wrapper.get('[data-testid="single-value"]').text()).toBeOneOf(rumours)
    await wrapper.get('[data-testid="copy-single"]').trigger('click')
    expect(writeText.mock.calls[1]![0]).toBe(`Rumores\nRumores: ${wrapper.get('[data-testid="single-value"]').text()}`)
  })

  it('un resultado guardado sin es se vuelve a resolver contra los datos y sale en español', async () => {
    const recipe = recipes.find(item => item.id === 'tavern')!
    const wrapper = await mountPanel('es')
    await wrapper.get('[data-testid="recipe"]').setValue('tavern')
    await wrapper.get('[data-testid="roll"]').trigger('click')
    const key = 'tool-state:tableGenerators'
    const stored = JSON.parse(window.localStorage.getItem(key)!)
    for (const field of stored.data.result.fields) { delete field.name.es; delete field.text.es }
    delete stored.data.result.title.es
    window.localStorage.setItem(key, JSON.stringify(stored))
    const again = await mountPanel('es')
    expect(again.get('[data-testid="result-card"] p.text-sm').text()).toBe(spanish(recipe.names))
    expect(again.findAll('[data-testid="field-row"] .text-muted').map(item => item.text())).toEqual(recipe.fields.map(field => spanish(field.names)))
    const first = recipe.fields[0]!
    expect(again.get('[data-testid="field-value"]').text()).toBeOneOf(recipeTexts('tavern', first.id))
  })

  it('tira la receta, bloquea un campo y persiste el estado', async () => {
    const wrapper = await mountPanel()
    expect(wrapper.find('[data-testid="field-row"]').exists()).toBe(false)
    await wrapper.get('[data-testid="recipe"]').setValue('tavern')
    await wrapper.get('[data-testid="roll"]').trigger('click')
    const rows = wrapper.findAll('[data-testid="field-row"]')
    expect(rows.length).toBeGreaterThan(0)
    const lock = wrapper.get('[data-testid="lock-name"]')
    await lock.trigger('click')
    expect(lock.attributes('aria-pressed')).toBe('true')
    const kept = wrapper.get('[data-testid="field-value"]').text()
    for (let i = 0; i < 5; i++) await wrapper.get('[data-testid="roll"]').trigger('click')
    expect(wrapper.get('[data-testid="field-value"]').text()).toBe(kept)
    const stored = JSON.parse(window.localStorage.getItem('tool-state:tableGenerators')!)
    expect(stored.data.locked).toEqual(['name'])
    expect(stored.data.result.fields.length).toBeGreaterThan(0)
  })

  it('copia texto plano', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const wrapper = await mountPanel()
    await wrapper.get('[data-testid="roll"]').trigger('click')
    await wrapper.get('[data-testid="copy"]').trigger('click')
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(writeText.mock.calls[0]![0]).toMatch(/^.+\n.+: .+/)
  })

  it('tira una lista suelta', async () => {
    const wrapper = await mountPanel()
    await wrapper.get('[data-testid="tab-list"]').trigger('click')
    await wrapper.get('[data-testid="roll-single"]').trigger('click')
    expect(wrapper.get('[data-testid="single-value"]').text()).not.toBe('')
  })

  it('el panel de ayuda está abierto por defecto y explica los tres pasos', async () => {
    const wrapper = await mountPanel()
    const help = wrapper.get('[data-testid="how-it-works"]')
    expect(help.attributes('open')).toBeDefined()
    expect(help.findAll('li')).toHaveLength(3)
  })

  it('las pestañas separan resultado completo y una lista, con flechas y estado guardado', async () => {
    const wrapper = await mountPanel()
    const recipeTab = wrapper.get('[data-testid="tab-recipe"]')
    const listTab = wrapper.get('[data-testid="tab-list"]')
    expect(recipeTab.attributes('aria-selected')).toBe('true')
    expect(wrapper.find('[data-testid="panel-recipe"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="panel-list"]').exists()).toBe(false)
    await recipeTab.trigger('keydown', { key: 'ArrowRight' })
    expect(listTab.attributes('aria-selected')).toBe('true')
    expect(wrapper.find('[data-testid="panel-list"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="roll"]').exists()).toBe(false)
    expect(JSON.parse(window.localStorage.getItem('tool-state:tableGenerators')!).data.mode).toBe('list')
    expect((await mountPanel()).get('[data-testid="tab-list"]').attributes('aria-selected')).toBe('true')
  })

  it('antes de tirar el resultado explica qué saldrá y cada control tiene ayuda', async () => {
    const wrapper = await mountPanel()
    expect(wrapper.get('[data-testid="empty-state"]').text()).toContain('You will get:')
    for (const id of ['gen-category-help', 'gen-recipe-help']) expect(wrapper.find(`#${id}`).text().length).toBeGreaterThan(10)
    await wrapper.get('[data-testid="tab-list"]').trigger('click')
    expect(wrapper.get('[data-testid="empty-state"]').text()).toContain('one entry')
    expect(wrapper.get('#gen-list-help').text().length).toBeGreaterThan(10)
  })

  it('cada candado tiene un tooltip y la pantalla no usa emojis', async () => {
    const wrapper = await mountPanel()
    await wrapper.get('[data-testid="roll"]').trigger('click')
    expect(wrapper.findAll('[data-testid="lock-tip"]').length).toBeGreaterThan(0)
    expect(wrapper.get('[data-testid="lock-tip"]').text()).toBe('Keep this when re-rolling')
    expect(wrapper.text()).not.toMatch(/\p{Extended_Pictographic}/u)
  })

  it('la pestaña "Una lista" ofrece todas las listas aunque se haya elegido una categoría', async () => {
    const wrapper = await mountPanel()
    await wrapper.get('[data-testid="category"]').setValue('tavern')
    await wrapper.get('[data-testid="tab-list"]').trigger('click')
    expect(wrapper.findAll('[data-testid="list"] option')).toHaveLength(generators.length)
  })
})
