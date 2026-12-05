import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { useNuxtApp } from '#imports'
import EncounterCalculator from './EncounterCalculator.vue'
import profile2014 from '~~/data/systems/5e-2014.json'
import profile2024 from '~~/data/systems/5e-2024.json'
import type { EncounterRules } from '~~/core/encounter'

const systems = [{ id: '5e-2014', names: { en: '5e (2014)' } }]
const props = { systemId: '5e-2014', rules: profile2014.encounter as EncounterRules, systems }
const creatures = [
  { id: 'goblin', label: 'Goblin', cr: '1/4' },
  { id: 'wolf', label: 'Wolf', cr: '1/4' },
]
const withCreatures = { ...props, creatures }

const mountEs = (extra: Record<string, unknown>) => mountSuspended(EncounterCalculator, { props: { ...props, ...extra }, route: '/es/dificultad-de-encuentro' })
const stored = () => JSON.parse(window.localStorage.getItem('tool-state:encounter:5e-2014')!).data

type Wrapper = Awaited<ReturnType<typeof mountSuspended>>
async function pick(wrapper: Wrapper, query: string) {
  const input = wrapper.get('[data-testid="creature-picker"] input')
  await input.setValue(query)
  await wrapper.get('[role=option]').trigger('click')
}

describe('EncounterCalculator without a creature list', () => {
  beforeEach(() => window.localStorage.clear())

  it('shows the empty state without enemies', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    expect(wrapper.find('[data-testid="encounter-none"]').exists()).toBe(true)
  })

  it('calculates the difficulty and persists the state with the old fields', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await wrapper.get('[data-testid="add-enemy"]').trigger('click')
    await wrapper.get('#enc-ecount-0').setValue(4)
    await wrapper.get('#enc-cr-0').setValue('2')
    expect(wrapper.get('[data-testid="total-xp"]').text()).toBe('1,800')
    expect(wrapper.get('[data-testid="multiplier"]').text()).toBe('×2')
    expect(stored().enemies[0]).toMatchObject({ cr: '2', count: 4 })
  })

  it('does not show the search box but does show "Custom creature"', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    expect(wrapper.find('[data-testid="creature-picker"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="add-custom"]').exists()).toBe(true)
  })
})

describe('EncounterCalculator with a creature list', () => {
  beforeEach(() => window.localStorage.clear())

  it('adds through search with an icon and CR · XP detail', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props: withCreatures })
    await wrapper.get('[data-testid="creature-picker"] input').setValue('gob')
    expect(wrapper.get('[role=option]').text()).toContain('CR 1/4 · 50 XP')
    expect(wrapper.find('[role=option] svg').exists()).toBe(true)
    await wrapper.get('[role=option]').trigger('click')
    const rows = wrapper.findAll('[data-testid="enemy-row"]')
    expect(rows).toHaveLength(1)
    expect(rows[0]!.get('[data-testid="row-name"]').text()).toBe('Goblin')
    expect(rows[0]!.get('[data-testid="row-meta"]').text()).toBe('CR 1/4 · 50 XP')
    expect(rows[0]!.find('[data-testid="row-icon"] svg').exists()).toBe(true)
    expect(wrapper.get('[data-testid="total-xp"]').text()).toBe('50')
    expect(stored().enemies[0]).toMatchObject({ creatureId: 'goblin', count: 1 })
  })

  it('adding the same creature twice leaves one row with count 2', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props: withCreatures })
    await pick(wrapper, 'goblin')
    await pick(wrapper, 'goblin')
    expect(wrapper.findAll('[data-testid="enemy-row"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="count"]').text()).toBe('2')
    expect(wrapper.get('[data-testid="total-xp"]').text()).toBe('100')
  })

  it('+ and − change the count, and − at 1 removes the row', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props: withCreatures })
    await pick(wrapper, 'wolf')
    await wrapper.get('[data-testid="inc"]').trigger('click')
    await wrapper.get('[data-testid="inc"]').trigger('click')
    expect(wrapper.get('[data-testid="count"]').text()).toBe('3')
    await wrapper.get('[data-testid="dec"]').trigger('click')
    expect(wrapper.get('[data-testid="count"]').text()).toBe('2')
    await wrapper.get('[data-testid="dec"]').trigger('click')
    expect(wrapper.get('[data-testid="dec"]').attributes('aria-label')).toBe('Remove Wolf')
    await wrapper.get('[data-testid="dec"]').trigger('click')
    expect(wrapper.findAll('[data-testid="enemy-row"]')).toHaveLength(0)
    expect(wrapper.find('[data-testid="encounter-none"]').exists()).toBe(true)
  })

  it('the remove button deletes the whole row', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props: withCreatures })
    await pick(wrapper, 'wolf')
    await wrapper.get('[data-testid="inc"]').trigger('click')
    await wrapper.get('[data-testid="remove"]').trigger('click')
    expect(wrapper.findAll('[data-testid="enemy-row"]')).toHaveLength(0)
  })

  it('creates a custom creature by CR or by XP', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props: withCreatures })
    await wrapper.get('[data-testid="add-custom"]').trigger('click')
    expect(wrapper.get('[data-testid="custom-submit"]').attributes('disabled')).toBeDefined()
    await wrapper.get('#enc-custom-name').setValue('Clockwork Hound')
    await wrapper.get('#enc-custom-cr').setValue('3')
    await wrapper.get('[data-testid="custom-form"]').trigger('submit')
    expect(wrapper.find('[data-testid="custom-form"]').exists()).toBe(false)

    await wrapper.get('[data-testid="add-custom"]').trigger('click')
    await wrapper.get('#enc-custom-name').setValue('Cult fanatic')
    await wrapper.get('#enc-custom-mode').setValue('xp')
    await wrapper.get('#enc-custom-xp').setValue(450)
    await wrapper.get('[data-testid="custom-form"]').trigger('submit')

    const rows = wrapper.findAll('[data-testid="enemy-row"]')
    expect(rows.map(r => r.get('[data-testid="row-name"]').text())).toEqual(['Clockwork Hound', 'Cult fanatic'])
    expect(rows.map(r => r.get('[data-testid="row-meta"]').text())).toEqual(['Custom · CR 3 · 700 XP', 'Custom · 450 XP'])
    expect(wrapper.get('[data-testid="total-xp"]').text()).toBe('1,150')
  })

  it('loads the old state (without creatureId) with the same calculation', async () => {
    window.localStorage.setItem('tool-state:encounter:5e-2014', JSON.stringify({
      version: 1,
      data: { party: [{ level: 1, count: 4 }], enemies: [{ mode: 'cr', cr: '2', xp: 100, count: 2 }, { mode: 'xp', cr: '1', xp: 700, count: 1 }] },
    }))
    const wrapper = await mountSuspended(EncounterCalculator, { props: withCreatures })
    const rows = wrapper.findAll('[data-testid="enemy-row"]')
    expect(rows.map(r => r.get('[data-testid="row-name"]').text())).toEqual(['CR 2', 'XP 700'])
    expect(rows.map(r => r.get('[data-testid="row-meta"]').text())).toEqual(['Manual · 450 XP', 'Manual · 700 XP'])
    expect(wrapper.get('[data-testid="total-xp"]').text()).toBe('1,600')
    // Without a creature list the same rows are still edited with the old fields
    window.localStorage.setItem('tool-state:encounter:5e-2014', window.localStorage.getItem('tool-state:encounter:5e-2014')!)
    const legacy = await mountSuspended(EncounterCalculator, { props })
    expect(legacy.findAll('[data-testid="enemy-legacy"]')).toHaveLength(2)
    expect(legacy.get('[data-testid="total-xp"]').text()).toBe('1,600')
  })

  it('loads saved rows that only have a creature id as plain CR rows', async () => {
    window.localStorage.setItem('tool-state:encounter:5e-2014', JSON.stringify({
      version: 1,
      data: { party: [{ level: 1, count: 4 }], enemies: [{ creatureId: 'adult-black-dragon', mode: 'cr', cr: '2', xp: 0, count: 3 }] },
    }))
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    expect(wrapper.findAll('[data-testid="enemy-legacy"]')).toHaveLength(1)
    expect((wrapper.get('#enc-cr-0').element as HTMLSelectElement).value).toBe('2')
    expect((wrapper.get('#enc-ecount-0').element as HTMLInputElement).value).toBe('3')
    expect(wrapper.text()).not.toContain('adult-black-dragon')
  })

  it('exporting and importing keeps picked and custom rows', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props: withCreatures })
    await pick(wrapper, 'wolf')
    await pick(wrapper, 'wolf')
    await wrapper.get('[data-testid="add-custom"]').trigger('click')
    await wrapper.get('#enc-custom-name').setValue('Clockwork Hound')
    await wrapper.get('[data-testid="custom-form"]').trigger('submit')
    // What is exported is the same { version, data } envelope that gets saved
    const exported = window.localStorage.getItem('tool-state:encounter:5e-2014')!
    wrapper.unmount()

    window.localStorage.clear()
    const fresh = await mountSuspended(EncounterCalculator, { props: withCreatures })
    expect(fresh.findAll('[data-testid="enemy-row"]')).toHaveLength(0)
    ;(fresh.findComponent({ name: 'ToolPage' }).vm as unknown as { $emit: (e: string, file: Blob) => void }).$emit('import', new Blob([exported]))
    await new Promise(resolve => setTimeout(resolve, 0))
    await fresh.vm.$nextTick()
    const rows = fresh.findAll('[data-testid="enemy-row"]')
    expect(rows.map(r => r.get('[data-testid="row-name"]').text())).toEqual(['Wolf', 'Clockwork Hound'])
    expect(rows[0]!.get('[data-testid="count"]').text()).toBe('2')
    expect(rows[1]!.attributes('data-kind')).toBe('custom')
  })

  it('shows names and texts in Spanish when in Spanish', async () => {
    const wrapper = await mountEs({ creatures: [{ id: 'wolf', label: 'Lobo', cr: '1/4' }] })
    await wrapper.get('[data-testid="creature-picker"] input').setValue('lobo')
    expect(wrapper.get('[role=option]').text()).toContain('Lobo')
    expect(wrapper.get('[role=option]').text()).toContain('VD 1/4 · 50 XP')
    await wrapper.get('[role=option]').trigger('click')
    expect(wrapper.get('[data-testid="row-name"]').text()).toBe('Lobo')
    expect(wrapper.get('[data-testid="row-meta"]').text()).toBe('VD 1/4 · 50 XP')
    expect(wrapper.get('[data-testid="add-custom"]').text()).toBe('Criatura propia')
  })
})

describe('EncounterResult in 2024', () => {
  // The Spanish route of the previous test leaves the language changed: switch back to English
  beforeEach(async () => {
    window.localStorage.clear()
    await useNuxtApp().$i18n.setLocale('en')
  })

  it('shows band icon and text (2024 reuses bands 1-3)', async () => {
    window.localStorage.setItem('tool-state:encounter:5e-2024', JSON.stringify({
      version: 1,
      data: { party: [{ level: 1, count: 1 }], enemies: [{ mode: 'xp', cr: '1', xp: 100000, count: 1 }] },
    }))
    const wrapper = await mountSuspended(EncounterCalculator, { props: { systemId: '5e-2024', rules: profile2024.encounter as EncounterRules, systems: [{ id: '5e-2024', names: { en: 'D&D 2024' } }] } })
    const band = wrapper.get('[data-testid="band"]')
    expect(band.attributes('data-band')).toBe('high')
    expect(band.text()).toBe('High')
    expect(band.find('[data-testid="band-icon"]').exists()).toBe(true)
    expect(band.classes()).toContain('text-band-3')
  })
})
