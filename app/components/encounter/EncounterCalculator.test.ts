import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { DOMWrapper } from '@vue/test-utils'
import { useNuxtApp } from '#imports'
import { LIBRARY_LIMITS, type Library } from '~~/core/library'
import EncounterCalculator from './EncounterCalculator.vue'
import profile2014 from '~~/data/systems/5e-2014.json'
import profile2024 from '~~/data/systems/5e-2024.json'
import type { EncounterRules } from '~~/core/encounter'

const systems = [{ id: '5e-2014', names: { en: '5e (2014)' } }]
const props = { systemId: '5e-2014', rules: profile2014.encounter as EncounterRules, systems }
const goblin = { id: 'goblin', name: 'Goblin', mode: 'cr' as const, cr: '1/4', tags: ['forest', 'sneaky'] }
const wolf = { id: 'wolf', name: 'Wolf', mode: 'cr' as const, cr: '1/4', tags: [] }
const creatures = [goblin, wolf]

const seedLibrary = (data: Partial<Library>) => window.localStorage.setItem('library:encounter:5e-2014', JSON.stringify({ version: 1, systemId: '5e-2014', data: { creatures: [], parties: [], ...data } }))
const seedState = (data: unknown) => window.localStorage.setItem('tool-state:encounter:5e-2014', JSON.stringify({ version: 1, data }))
const mountEs = () => mountSuspended(EncounterCalculator, { props, route: '/es/dificultad-de-encuentro' })
const stored = () => JSON.parse(window.localStorage.getItem('tool-state:encounter:5e-2014')!).data
const storedLibrary = (): Library => JSON.parse(window.localStorage.getItem('library:encounter:5e-2014')!).data

type Wrapper = Awaited<ReturnType<typeof mountSuspended>>
async function pick(wrapper: Wrapper, query: string) {
  const input = wrapper.get('[data-testid="creature-picker"] input')
  await input.setValue(query)
  await wrapper.get('[role=option]').trigger('click')
}
const click = (wrapper: Wrapper, id: string) => wrapper.get(`[data-testid="${id}"]`).trigger('click')
const text = (wrapper: Wrapper, id: string) => wrapper.get(`[data-testid="${id}"]`).text()
const rowTexts = (wrapper: Wrapper, id: string) => wrapper.findAll(`[data-testid="enemy-row"] [data-testid="${id}"]`).map((item: DOMWrapper<Element>) => item.text())
const partyValues = (wrapper: Wrapper) => wrapper.findAll('[data-testid="party"] li').map((item: DOMWrapper<Element>) => item.findAll('input').map((input: DOMWrapper<Element>) => (input.element as HTMLInputElement).value))
async function addCustomRow(wrapper: Wrapper, name: string, cr = '1') {
  await click(wrapper, 'add-custom')
  await wrapper.get('#enc-custom-name').setValue(name)
  await wrapper.get('#enc-custom-cr').setValue(cr)
  await wrapper.get('[data-testid="custom-form"]').trigger('submit')
}

describe('EncounterCalculator with an empty library', () => {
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

  it('shows a hint to the library panel instead of the picker', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    expect(wrapper.find('[data-testid="creature-picker"]').exists()).toBe(false)
    expect(text(wrapper, 'picker-empty')).toContain('"My library" panel')
    expect(wrapper.find('[data-testid="add-custom"]').exists()).toBe(true)
  })

  it('shows the picker as soon as the panel saves a creature', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await click(wrapper, 'tab-creatures')
    await click(wrapper, 'new-creature')
    await wrapper.get('#lib-creature-name').setValue('Imp')
    await wrapper.get('[data-testid="creature-form"]').trigger('submit')
    expect(wrapper.find('[data-testid="picker-empty"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="creature-picker"]').exists()).toBe(true)
  })
})

describe('EncounterCalculator with library creatures', () => {
  beforeEach(() => {
    window.localStorage.clear()
    seedLibrary({ creatures })
  })

  it('adds a linked row through search, with CR, XP and tags as detail', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await wrapper.get('[data-testid="creature-picker"] input').setValue('gob')
    expect(wrapper.get('[role=option]').text()).toContain('CR 1/4 · 50 XP · forest, sneaky')
    expect(wrapper.find('[role=option] svg').exists()).toBe(true)
    await wrapper.get('[role=option]').trigger('click')
    const rows = wrapper.findAll('[data-testid="enemy-row"]')
    expect(rows).toHaveLength(1)
    expect(rows[0]!.get('[data-testid="row-name"]').text()).toBe('Goblin')
    expect(rows[0]!.get('[data-testid="row-meta"]').text()).toBe('Library · CR 1/4 · 50 XP')
    expect(rows[0]!.attributes('data-kind')).toBe('linked')
    expect(rows[0]!.get('[data-testid="row-icon"]').attributes('data-icon')).toBe('book-open')
    expect(rows[0]!.find('[data-testid="save-to-library"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="total-xp"]').text()).toBe('50')
    expect(stored().enemies[0]).toMatchObject({ libraryId: 'goblin', name: 'Goblin', cr: '1/4', count: 1 })
  })

  it('adding the same creature twice leaves one row with count 2', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await pick(wrapper, 'goblin')
    await pick(wrapper, 'goblin')
    expect(wrapper.findAll('[data-testid="enemy-row"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="count"]').text()).toBe('2')
    expect(wrapper.get('[data-testid="total-xp"]').text()).toBe('100')
  })

  it('+ and − change the count, and − at 1 removes the row', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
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
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await pick(wrapper, 'wolf')
    await wrapper.get('[data-testid="inc"]').trigger('click')
    await wrapper.get('[data-testid="remove"]').trigger('click')
    expect(wrapper.findAll('[data-testid="enemy-row"]')).toHaveLength(0)
  })

  it('creates a custom creature by CR or by XP', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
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
    seedState({ party: [{ level: 1, count: 4 }], enemies: [{ mode: 'cr', cr: '2', xp: 100, count: 2 }, { mode: 'xp', cr: '1', xp: 700, count: 1 }] })
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    expect(wrapper.findAll('[data-testid="enemy-legacy"]')).toHaveLength(2)
    expect(text(wrapper, 'total-xp')).toBe('1,600')
  })

  it('keeps a saved picked row as a custom one that can be saved', async () => {
    seedState({ party: [{ level: 1, count: 4 }], enemies: [{ creatureId: 'goblin', name: 'Old goblin', mode: 'cr', cr: '2', xp: 0, count: 1 }] })
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    expect(rowTexts(wrapper, 'row-meta')).toEqual(['Custom · CR 2 · 450 XP'])
    await click(wrapper, 'save-to-library')
    expect(stored().enemies[0].creatureId).toBeUndefined()
    expect(stored().enemies[0].libraryId).toBe(storedLibrary().creatures[2]!.id)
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

  it('exporting and importing keeps linked and custom rows', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await pick(wrapper, 'wolf')
    await pick(wrapper, 'wolf')
    await wrapper.get('[data-testid="add-custom"]').trigger('click')
    await wrapper.get('#enc-custom-name').setValue('Clockwork Hound')
    await wrapper.get('[data-testid="custom-form"]').trigger('submit')
    // What is exported is the same { version, data } envelope that gets saved
    const exported = window.localStorage.getItem('tool-state:encounter:5e-2014')!
    wrapper.unmount()

    window.localStorage.removeItem('tool-state:encounter:5e-2014')
    const fresh = await mountSuspended(EncounterCalculator, { props })
    expect(fresh.findAll('[data-testid="enemy-row"]')).toHaveLength(0)
    ;(fresh.findComponent({ name: 'ToolPage' }).vm as unknown as { $emit: (e: string, file: Blob) => void }).$emit('import', new Blob([exported]))
    await new Promise(resolve => setTimeout(resolve, 0))
    await fresh.vm.$nextTick()
    const rows = fresh.findAll('[data-testid="enemy-row"]')
    expect(rows.map(r => r.get('[data-testid="row-name"]').text())).toEqual(['Wolf', 'Clockwork Hound'])
    expect(rows[0]!.get('[data-testid="count"]').text()).toBe('2')
    expect(rows.map(r => r.attributes('data-kind'))).toEqual(['linked', 'custom'])
  })

  it('shows texts in Spanish when in Spanish', async () => {
    const wrapper = await mountEs()
    await wrapper.get('[data-testid="creature-picker"] input').setValue('wolf')
    expect(wrapper.get('[role=option]').text()).toContain('VD 1/4 · 50 XP')
    await wrapper.get('[role=option]').trigger('click')
    expect(text(wrapper, 'row-meta')).toBe('Biblioteca · VD 1/4 · 50 XP')
    expect(text(wrapper, 'add-custom')).toBe('Criatura propia')
    await addCustomRow(wrapper, 'Perro')
    expect(text(wrapper, 'save-to-library')).toContain('Guardar en la biblioteca')
    await click(wrapper, 'save-party')
    expect(text(wrapper, 'party-notice')).toContain('Guardado como "Grupo 1"')
    expect(text(wrapper, 'use-party')).toBe('Usar grupo')
  })
})

describe('EncounterCalculator linked rows', () => {
  beforeEach(async () => {
    window.localStorage.clear()
    await useNuxtApp().$i18n.setLocale('en')
  })

  it('follows edits of the library creature and keeps the last values when it is deleted', async () => {
    seedLibrary({ creatures: [goblin] })
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await pick(wrapper, 'goblin')

    await click(wrapper, 'edit-creature')
    await wrapper.get('#lib-creature-cr').setValue('2')
    await wrapper.get('[data-testid="creature-form"]').trigger('submit')
    expect(rowTexts(wrapper, 'row-meta')).toEqual(['Library · CR 2 · 450 XP'])
    expect(text(wrapper, 'total-xp')).toBe('450')

    await click(wrapper, 'edit-creature')
    await wrapper.get('#lib-creature-name').setValue('Chief')
    await wrapper.get('#lib-creature-mode').setValue('xp')
    await wrapper.get('#lib-creature-xp').setValue('700')
    await wrapper.get('[data-testid="creature-form"]').trigger('submit')
    expect(text(wrapper, 'total-xp')).toBe('700')

    await click(wrapper, 'delete-creature')
    expect(rowTexts(wrapper, 'row-name')).toEqual(['Chief'])
    expect(rowTexts(wrapper, 'row-meta')).toEqual(['Custom · 700 XP'])
    expect(text(wrapper, 'total-xp')).toBe('700')
    expect(stored().enemies[0]).toMatchObject({ libraryId: 'goblin', name: 'Chief', mode: 'xp', xp: 700 })
  })

  it('reloads linked rows with the current library values', async () => {
    seedLibrary({ creatures: [goblin] })
    const first = await mountSuspended(EncounterCalculator, { props })
    await pick(first, 'goblin')
    await pick(first, 'goblin')
    first.unmount()

    // The creature changes while the screen is closed
    seedLibrary({ creatures: [{ ...goblin, name: 'Boss', cr: '2' }] })
    const second = await mountSuspended(EncounterCalculator, { props })
    expect(rowTexts(second, 'row-name')).toEqual(['Boss'])
    expect(text(second, 'count')).toBe('2')
    expect(text(second, 'total-xp')).toBe('900')
    expect(stored().enemies[0]).toMatchObject({ libraryId: 'goblin', name: 'Boss', cr: '2' })
    second.unmount()

    window.localStorage.removeItem('library:encounter:5e-2014')
    const third = await mountSuspended(EncounterCalculator, { props })
    expect(rowTexts(third, 'row-name')).toEqual(['Boss'])
    expect(text(third, 'total-xp')).toBe('900')
  })

  it('does not count a CR that the system does not list', async () => {
    seedLibrary({ creatures: [{ ...goblin, cr: 'toString' }] })
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await pick(wrapper, 'goblin')
    expect(rowTexts(wrapper, 'row-meta')).toEqual(['Library · CR toString · no XP in this system'])
    expect(text(wrapper, 'total-xp')).toBe('0')
    expect(wrapper.text()).not.toContain('NaN')
  })

  it('saves a custom row to the library and links it', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await addCustomRow(wrapper, 'Clockwork Hound', '3')
    expect(wrapper.get('[data-testid="row-icon"]').attributes('data-icon')).toBe('pencil')
    await click(wrapper, 'save-to-library')
    const [creature] = storedLibrary().creatures
    expect(creature).toMatchObject({ name: 'Clockwork Hound', mode: 'cr', cr: '3', tags: [] })
    expect(stored().enemies[0]).toMatchObject({ libraryId: creature!.id })
    expect(wrapper.get('[data-testid="enemy-row"]').attributes('data-kind')).toBe('linked')
    expect(wrapper.find('[data-testid="save-to-library"]').exists()).toBe(false)
    expect(text(wrapper, 'save-notice')).toBe('Clockwork Hound saved to your library.')
    await pick(wrapper, 'clockwork')
    expect(text(wrapper, 'count')).toBe('2')
  })

  it('hides "Save to library" when the library is full', async () => {
    seedLibrary({ creatures: Array.from({ length: LIBRARY_LIMITS.creatures }, (_, i) => ({ ...goblin, id: `id${i}` })) })
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await addCustomRow(wrapper, 'Extra')
    expect(wrapper.find('[data-testid="save-to-library"]').exists()).toBe(false)
  })
})

describe('EncounterCalculator saved parties', () => {
  beforeEach(async () => {
    window.localStorage.clear()
    await useNuxtApp().$i18n.setLocale('en')
  })
  const party = (id: string, name: string, ...levels: number[]) => ({ id, name, characters: levels.map((level, i) => ({ id: `${id}-${i}`, level })) })

  it('"Use party" sets the party rows, lowering levels the system does not reach', async () => {
    seedLibrary({ parties: [party('a', 'Heroes', 5, 3, 5), party('b', 'Legends', 20, 25)] })
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    expect(wrapper.get('[data-testid="use-party"]').attributes('disabled')).toBeDefined()
    await wrapper.get('#enc-saved-party').setValue('a')
    await click(wrapper, 'use-party')
    expect(partyValues(wrapper)).toEqual([['3', '1'], ['5', '2']])
    expect(stored().party).toEqual([{ level: 3, count: 1 }, { level: 5, count: 2 }])
    expect(text(wrapper, 'party-notice')).toBe('Loaded "Heroes".')

    await wrapper.get('#enc-saved-party').setValue('b')
    await click(wrapper, 'use-party')
    expect(partyValues(wrapper)).toEqual([['20', '2']])
    expect(text(wrapper, 'party-notice')).toContain('lowered to 20')
  })

  it('"Save current party" creates a library party with the next free name', async () => {
    seedLibrary({ parties: [party('a', 'Party 1', 2)] })
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await click(wrapper, 'save-party')
    expect(storedLibrary().parties[1]!.name).toBe('Party 2')
    expect(storedLibrary().parties[1]!.characters.map(item => item.level)).toEqual([1, 1, 1, 1])
    expect(text(wrapper, 'party-notice')).toBe('Saved as "Party 2". You can rename it in the "My library" panel.')
    expect(wrapper.findAll('[data-testid="party-entry"]')).toHaveLength(2)
  })

  it('says when only the first characters fit', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await wrapper.get('#enc-pcount-0').setValue(15)
    await click(wrapper, 'save-party')
    expect(storedLibrary().parties[0]!.characters).toHaveLength(LIBRARY_LIMITS.partyCharacters)
    expect(text(wrapper, 'party-notice')).toContain(`only the first ${LIBRARY_LIMITS.partyCharacters}`)
  })

  it('cannot save without characters or with a full library', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await wrapper.get('#enc-pcount-0').setValue(0)
    expect(wrapper.get('[data-testid="save-party"]').attributes('disabled')).toBeDefined()
    wrapper.unmount()
    window.localStorage.clear()
    seedLibrary({ parties: Array.from({ length: LIBRARY_LIMITS.parties }, (_, i) => party(`p${i}`, `P${i}`, 1)) })
    const full = await mountSuspended(EncounterCalculator, { props })
    expect(full.get('[data-testid="save-party"]').attributes('disabled')).toBeDefined()
    expect(full.find('[data-testid="save-party-full"]').exists()).toBe(true)
  })
})

describe('EncounterCalculator party by character', () => {
  const named = { id: 'a', name: 'Thursday', characters: [{ id: 'a-0', name: 'Mira', className: 'Rogue', level: 4 }, { id: 'a-1', level: 5 }] }
  const value = (wrapper: Wrapper, id: string) => (wrapper.get(id).element as HTMLInputElement).value

  beforeEach(() => window.localStorage.clear())

  it('keeps the difficulty when switching, and adds and removes characters', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await click(wrapper, 'add-enemy')
    const before = text(wrapper, 'result-card')
    await click(wrapper, 'party-mode-individuals')
    expect(wrapper.findAll('[data-testid="characters"] li')).toHaveLength(4)
    expect(text(wrapper, 'result-card')).toBe(before)
    await click(wrapper, 'add-character')
    expect(text(wrapper, 'character-count')).toBe('5 of 12')
    await click(wrapper, 'remove-character')
    await wrapper.get('#enc-char-name-0').setValue('Mira')
    await wrapper.get('#enc-char-class-0').setValue('Rogue')
    expect(stored().characters[0]).toEqual({ name: 'Mira', className: 'Rogue', level: 1 })
  })

  it('loads a saved party with names, hides them in groups and saves them', async () => {
    seedLibrary({ parties: [named] })
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await wrapper.get('#enc-saved-party').setValue('a')
    await click(wrapper, 'use-party')
    expect(text(wrapper, 'party-notice')).toContain('Switch to Characters')
    await click(wrapper, 'party-mode-individuals')
    expect(value(wrapper, '#enc-char-name-0')).toBe('Mira')
    expect(value(wrapper, '#enc-char-class-0')).toBe('Rogue')
    await click(wrapper, 'save-party')
    expect(storedLibrary().parties[1]!.characters).toMatchObject([{ name: 'Mira', className: 'Rogue', level: 4 }, { level: 5 }])
    await click(wrapper, 'party-mode-groups')
    expect(partyValues(wrapper)).toEqual([['4', '1'], ['5', '1']])
  })

  it('stays in groups when the party does not fit one by one', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await wrapper.get('#enc-pcount-0').setValue(15)
    await click(wrapper, 'party-mode-individuals')
    expect(text(wrapper, 'party-notice')).toContain('add up to 15')
    expect(partyValues(wrapper)).toEqual([['1', '15']])
  })
})

describe('EncounterCalculator layout and help', () => {
  beforeEach(async () => {
    window.localStorage.clear()
    await useNuxtApp().$i18n.setLocale('en')
  })

  it('splits party and enemies into numbered steps, after the guide', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    expect(wrapper.get('[data-testid="inputs"] details summary').text()).toContain('How it works')
    const party = wrapper.get('[data-testid="party-section"]')
    expect(party.get('[data-testid="step"]').text()).toBe('1')
    expect(party.find('[data-testid="party"]').exists()).toBe(true)
    const enemies = wrapper.get('[data-testid="enemies-section"]')
    expect(enemies.get('[data-testid="step"]').text()).toBe('2')
    expect(enemies.find('[data-testid="enemies"]').exists()).toBe(true)
    expect(enemies.find('[data-testid="xp-source-help"]').exists()).toBe(true)
  })

  it('puts the library in the side column, outside the calculator', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    expect(wrapper.find('[data-testid="inputs"] [data-testid="library-panel"]').exists()).toBe(false)
    const side = wrapper.get('[data-testid="history"]')
    expect(side.find('[data-testid="library-panel"]').exists()).toBe(true)
    expect(side.attributes('aria-label')).toBe('My library')
    // After the result in the document, so it follows it on small screens
    const order = wrapper.get('[data-testid="result"]').element.compareDocumentPosition(side.element)
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('explains the multiplier and adjusted XP only when the system uses them', async () => {
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    for (const id of ['multiplier-help', 'adjusted-xp-help', 'thresholds-help']) expect(wrapper.find(`[data-testid="${id}"]`).exists()).toBe(true)
    expect(text(wrapper, 'thresholds-help')).toContain('adjusted XP')
    wrapper.unmount()

    const other = await mountSuspended(EncounterCalculator, { props: { ...props, systemId: '5e-2024', rules: profile2024.encounter as EncounterRules } })
    expect(other.find('[data-testid="multiplier-help"]').exists()).toBe(false)
    expect(other.find('[data-testid="adjusted-xp-help"]').exists()).toBe(false)
    expect(text(other, 'thresholds-help')).toContain('XP budgets')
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

describe('EncounterCalculator guide hints', () => {
  beforeEach(() => {
    window.localStorage.clear()
    clearNuxtState(['guide-enabled', 'guide-ready'])
  })

  const hints = async (enabled: boolean) => {
    window.localStorage.setItem('guide', JSON.stringify({ version: 1, data: { enabled } }))
    const wrapper = await mountSuspended(EncounterCalculator, { props })
    await nextTick()
    return wrapper
  }

  it('shows a hint under each main section when the guide is on', async () => {
    const wrapper = await hints(true)
    expect(wrapper.findAll('[data-testid="guide-hint"]')).toHaveLength(2)
    expect(wrapper.find('[data-testid="party-section"] [data-testid="guide-hint"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="enemies-section"] [data-testid="guide-hint"]').exists()).toBe(true)
  })

  it('shows no hints when the guide is off', async () => {
    const wrapper = await hints(false)
    expect(wrapper.find('[data-testid="guide-hint"]').exists()).toBe(false)
  })
})

describe('EncounterCalculator library entries', () => {
  beforeEach(async () => {
    window.localStorage.clear()
    await useNuxtApp().$i18n.setLocale('en')
  })
  const ana = { id: 'ana', name: 'Ana', level: 5 }
  const heroes = { id: 'heroes', name: 'Heroes', characters: [{ id: 'h1', level: 3 }, { id: 'h2', level: 4 }] }
  const mountLibrary = () => {
    seedLibrary({ characters: [ana], parties: [heroes], creatures })
    return mountSuspended(EncounterCalculator, { props })
  }
  const add = (wrapper: Wrapper, label: string) => wrapper.get(`[aria-label="${label}"]`).trigger('click')
  const characterNames = (wrapper: Wrapper) => wrapper.findAll('[data-field="character-name"]').map((item: DOMWrapper<Element>) => (item.element as HTMLInputElement).value)

  it('adds a character from the library, switching from blocks to characters and back', async () => {
    seedState({ party: [{ level: 1, count: 2 }], enemies: [] })
    const wrapper = await mountLibrary()
    await add(wrapper, 'Add to party: Ana')
    expect(stored().partyMode).toBe('individuals')
    expect(stored().party).toEqual([{ level: 1, count: 2 }])
    expect(characterNames(wrapper)).toEqual(['', '', 'Ana'])
    expect(text(wrapper, 'party-notice')).toBe('Ana joined the party.')
    await click(wrapper, 'party-mode-groups')
    expect(partyValues(wrapper)).toEqual([['1', '2'], ['5', '1']])
  })

  it('updates the difficulty after each add', async () => {
    const wrapper = await mountLibrary()
    await add(wrapper, 'Add to enemies: Goblin')
    const before = text(wrapper, 'total-xp')
    await add(wrapper, 'Add to enemies: Wolf')
    expect(text(wrapper, 'total-xp')).not.toBe(before)
    // A party of two is smaller than the default one, which raises the multiplier
    const multiplier = text(wrapper, 'multiplier')
    await add(wrapper, 'Add to party: Heroes')
    expect(text(wrapper, 'multiplier')).not.toBe(multiplier)
  })

  it('loads the characters of a library party', async () => {
    const wrapper = await mountLibrary()
    await add(wrapper, 'Add to party: Heroes')
    expect(stored().party).toEqual([{ level: 3, count: 1 }, { level: 4, count: 1 }])
  })

  it('adds a creature to the enemies, bumping the same one', async () => {
    const wrapper = await mountLibrary()
    await add(wrapper, 'Add to enemies: Goblin')
    await add(wrapper, 'Add to enemies: Goblin')
    expect(rowTexts(wrapper, 'count')).toEqual(['2'])
  })

  it('marks the valid section and refuses the other while dragging', async () => {
    const wrapper = await mountLibrary()
    await wrapper.get('[data-testid="character-row"]').trigger('dragstart')
    expect(wrapper.get('[data-testid="party-section"]').attributes('data-drop')).toBe('valid')
    expect(wrapper.get('[data-testid="enemies-section"]').attributes('data-drop')).toBe('refused')
    expect(text(wrapper, 'drop-refused')).toBe('Characters can only join the party')
    await wrapper.get('[data-testid="character-row"]').trigger('dragend')
    expect(wrapper.find('[data-testid="drop-refused"]').exists()).toBe(false)

    await click(wrapper, 'tab-creatures')
    await wrapper.get('[data-testid="creature-row"]').trigger('dragstart')
    expect(wrapper.get('[data-testid="enemies-section"]').attributes('data-drop')).toBe('valid')
    expect(text(wrapper, 'drop-refused')).toBe('Creatures can only join the enemies')
  })

  it('adds an entry dropped on its section and ignores a drop on the other one', async () => {
    const wrapper = await mountLibrary()
    await wrapper.get('[data-testid="character-row"]').trigger('dragstart')
    await wrapper.get('[data-testid="enemies-section"]').trigger('drop')
    expect(wrapper.findAll('[data-testid="enemy-row"]')).toHaveLength(0)
    expect(wrapper.find('[data-testid="characters"]').exists()).toBe(false)

    await wrapper.get('[data-testid="character-row"]').trigger('dragstart')
    await wrapper.get('[data-testid="party-section"]').trigger('drop')
    expect(stored().characters.at(-1)).toEqual({ name: 'Ana', level: 5 })

    await click(wrapper, 'tab-creatures')
    await wrapper.get('[data-testid="creature-row"]').trigger('dragstart')
    await wrapper.get('[data-testid="party-section"]').trigger('drop')
    expect(stored().enemies).toEqual([])
    await wrapper.get('[data-testid="creature-row"]').trigger('dragstart')
    await wrapper.get('[data-testid="enemies-section"]').trigger('drop')
    expect(rowTexts(wrapper, 'row-name')).toEqual(['Goblin'])
  })
})
