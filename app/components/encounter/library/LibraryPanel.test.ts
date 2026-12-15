import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { LIBRARY_LIMITS, type Library } from '~~/core/library'
import { useEncounterLibrary } from '~/composables/useEncounterLibrary'
import LibraryPanel from './LibraryPanel.vue'

const SYSTEM = 'system-a'
const KEY = 'library:encounter:system-a'
const crOptions = ['0', '1/4', '1', '2']
const xpByCr = { '0': 10, '1/4': 50, '1': 200, '2': 450 }

// Stands for the encounter screen: it owns the only library instance and passes it down
const Host = defineComponent({
  setup() {
    const store = useEncounterLibrary(SYSTEM)
    return () => h(LibraryPanel, { store, crOptions, xpByCr })
  },
})

const mount = (route = '/') => mountSuspended(Host, { route })
type Wrapper = Awaited<ReturnType<typeof mount>>

const stored = (): Library => JSON.parse(window.localStorage.getItem(KEY)!).data
// Libraries saved before characters existed have no such list
type OldLibrary = Omit<Library, 'characters'>
const seed = (data: OldLibrary) => window.localStorage.setItem(KEY, JSON.stringify({ version: 1, systemId: SYSTEM, data }))
const goblin = { id: 'g', name: 'Goblin', mode: 'cr' as const, cr: '1/4', tags: ['forest'] }
const ogre = { id: 'o', name: 'Ogre', mode: 'xp' as const, xp: 450, tags: ['cave'] }
const heroes = { id: 'p', name: 'Heroes', characters: [{ id: 'c1', name: 'Ana', className: 'Wizard', level: 3 }] }
const names = (wrapper: Wrapper, entry: string) => wrapper.findAll(`[data-testid="${entry}"] [data-testid="entry-name"]`).map(item => item.text())
const click = (wrapper: Wrapper, id: string) => wrapper.get(`[data-testid="${id}"]`).trigger('click')
const disabled = (wrapper: Wrapper, id: string) => wrapper.get(`[data-testid="${id}"]`).attributes('disabled') !== undefined

async function importFile(wrapper: Wrapper, content: string) {
  const input = wrapper.get('[data-testid="library-import-input"]')
  Object.defineProperty(input.element, 'files', { value: [new File([content], 'backup.json')], configurable: true })
  await input.trigger('change')
  await settle()
}
// Reading a file takes more than a microtask
async function settle() {
  await new Promise(resolve => setTimeout(resolve, 20))
  await flushPromises()
}
const libraryFile = (data: OldLibrary, systemId = SYSTEM) => JSON.stringify({ version: 1, systemId, data })

describe('LibraryPanel creatures', () => {
  beforeEach(() => window.localStorage.clear())

  it('creates a creature by CR with tags', async () => {
    const wrapper = await mount()
    expect(wrapper.find('[data-testid="no-creatures"]').exists()).toBe(true)
    await click(wrapper, 'new-creature')
    expect(disabled(wrapper, 'creature-save')).toBe(true)
    expect(wrapper.findAll('#lib-creature-cr option').map(item => item.text())).toEqual(crOptions)
    await wrapper.get('#lib-creature-name').setValue('  Goblin boss ')
    await wrapper.get('#lib-creature-cr').setValue('2')
    await wrapper.get('#lib-creature-tags').setValue('forest, boss, , forest')
    await wrapper.get('[data-testid="creature-form"]').trigger('submit')
    expect(wrapper.find('[data-testid="creature-form"]').exists()).toBe(false)
    expect(names(wrapper, 'creature-entry')).toEqual(['Goblin boss'])
    expect(wrapper.get('[data-testid="entry-meta"]').text()).toBe('CR 2 · 450 XP')
    expect(wrapper.findAll('[data-testid="entry-tag"]').map(item => item.text())).toEqual(['forest', 'boss'])
    expect(wrapper.get('[data-testid="creature-usage"]').text()).toBe(`1 of ${LIBRARY_LIMITS.creatures}`)
    expect(stored().creatures[0]).toMatchObject({ name: 'Goblin boss', mode: 'cr', cr: '2', tags: ['forest', 'boss'] })
  })

  it('lists creatures whose CR is the name of an object member', async () => {
    seed({ creatures: [{ ...goblin, cr: 'toString' }, { ...goblin, id: 'v', cr: 'valueOf' }], parties: [] })
    const wrapper = await mount()
    expect(wrapper.findAll('[data-testid="entry-meta"]').map(item => item.text())).toEqual(['CR toString', 'CR valueOf'])
  })

  it('edits a creature, switching to XP without losing its CR', async () => {
    seed({ creatures: [goblin], parties: [] })
    const wrapper = await mount()
    await click(wrapper, 'edit-creature')
    expect((wrapper.get('#lib-creature-name').element as HTMLInputElement).value).toBe('Goblin')
    await wrapper.get('#lib-creature-name').setValue('Chief')
    await wrapper.get('#lib-creature-mode').setValue('xp')
    await wrapper.get('#lib-creature-xp').setValue('-5')
    expect((wrapper.get('#lib-creature-xp').element as HTMLInputElement).value).toBe('0')
    await wrapper.get('#lib-creature-xp').setValue('700')
    await wrapper.get('[data-testid="creature-form"]').trigger('submit')
    expect(wrapper.get('[data-testid="entry-meta"]').text()).toBe('700 XP')
    expect(stored().creatures).toEqual([{ ...goblin, name: 'Chief', mode: 'xp', xp: 700 }])
  })

  it('cancelling an edit changes nothing', async () => {
    seed({ creatures: [goblin], parties: [] })
    const wrapper = await mount()
    await click(wrapper, 'edit-creature')
    await wrapper.get('#lib-creature-name').setValue('Other')
    await wrapper.get('[data-testid="creature-form"]').trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[data-testid="creature-form"]').exists()).toBe(false)
    expect(stored().creatures).toEqual([goblin])
  })

  it('blocks saving with too many or too long tags', async () => {
    const wrapper = await mount()
    await click(wrapper, 'new-creature')
    await wrapper.get('#lib-creature-name').setValue('Imp')
    await wrapper.get('#lib-creature-tags').setValue(Array.from({ length: LIBRARY_LIMITS.tags + 1 }, (_, i) => `t${i}`).join(','))
    expect(wrapper.get('[data-testid="creature-form-error"]').text()).toContain(`up to ${LIBRARY_LIMITS.tags} tags`)
    expect(disabled(wrapper, 'creature-save')).toBe(true)
    await wrapper.get('#lib-creature-tags').setValue('x'.repeat(LIBRARY_LIMITS.tagLength + 1))
    expect(wrapper.get('[data-testid="creature-form-error"]').text()).toContain(String(LIBRARY_LIMITS.tagLength))
    expect(disabled(wrapper, 'creature-save')).toBe(true)
  })

  it('deletes a creature', async () => {
    seed({ creatures: [goblin, ogre], parties: [] })
    const wrapper = await mount()
    expect(wrapper.get('[data-testid="delete-creature"]').attributes('aria-label')).toBe('Delete Goblin')
    await click(wrapper, 'delete-creature')
    expect(names(wrapper, 'creature-entry')).toEqual(['Ogre'])
    expect(stored().creatures).toEqual([ogre])
  })

  it('filters by name or tag', async () => {
    seed({ creatures: [goblin, ogre], parties: [] })
    const wrapper = await mount()
    await wrapper.get('#lib-filter').setValue('ogr')
    expect(names(wrapper, 'creature-entry')).toEqual(['Ogre'])
    await wrapper.get('#lib-filter').setValue('FOREST')
    expect(names(wrapper, 'creature-entry')).toEqual(['Goblin'])
    await wrapper.get('#lib-filter').setValue('dragon')
    expect(names(wrapper, 'creature-entry')).toEqual([])
    expect(wrapper.find('[data-testid="no-matches"]').exists()).toBe(true)
  })

  it('disables the add button when the library is full', async () => {
    seed({ creatures: Array.from({ length: LIBRARY_LIMITS.creatures }, (_, i) => ({ ...goblin, id: `id${i}` })), parties: [] })
    const wrapper = await mount()
    expect(disabled(wrapper, 'new-creature')).toBe(true)
    expect(wrapper.get('[data-testid="creature-limit"]').text()).toContain(String(LIBRARY_LIMITS.creatures))
  })
})

describe('LibraryPanel parties', () => {
  beforeEach(() => window.localStorage.clear())

  it('creates a party with optional name and class, and shows the class note', async () => {
    const wrapper = await mount()
    await click(wrapper, 'section-parties')
    await click(wrapper, 'new-party')
    expect(wrapper.get('[data-testid="class-note"]').text()).toContain('only a label')
    await wrapper.get('#lib-party-name').setValue('Heroes')
    await wrapper.get('#lib-char-name-0').setValue('Ana')
    await wrapper.get('#lib-char-class-0').setValue('Wizard')
    await wrapper.get('#lib-char-level-0').setValue('99')
    expect((wrapper.get('#lib-char-level-0').element as HTMLInputElement).value).toBe(String(LIBRARY_LIMITS.maxLevel))
    await wrapper.get('#lib-char-level-0').setValue('4')
    await click(wrapper, 'add-character')
    await wrapper.get('[data-testid="party-form"]').trigger('submit')
    expect(wrapper.findAll('[data-testid="entry-character"]').map(item => item.text())).toEqual(['Ana · Wizard · level 4', 'Character 2 · level 4'])
    expect(stored().parties[0]!.characters.map(({ id: _id, ...rest }) => rest)).toEqual([{ name: 'Ana', className: 'Wizard', level: 4 }, { level: 4 }])
  })

  it('edits a party, removing a character, and deletes it', async () => {
    seed({ creatures: [], parties: [{ ...heroes, characters: [...heroes.characters, { id: 'c2', level: 5 }] }] })
    const wrapper = await mount()
    await click(wrapper, 'edit-party')
    await wrapper.get('#lib-party-name').setValue('Villains')
    await wrapper.findAll('[data-testid="remove-character"]')[1]!.trigger('click')
    // The last character cannot be removed
    expect(disabled(wrapper, 'remove-character')).toBe(true)
    await wrapper.get('[data-testid="party-form"]').trigger('submit')
    expect(stored().parties).toEqual([{ ...heroes, name: 'Villains' }])
    await click(wrapper, 'delete-party')
    expect(stored().parties).toEqual([])
    expect(wrapper.find('[data-testid="no-parties"]').exists()).toBe(true)
  })

  it('stops at the character and party limits', async () => {
    const wrapper = await mount()
    await click(wrapper, 'new-party')
    for (let i = 1; i < LIBRARY_LIMITS.partyCharacters; i++) await click(wrapper, 'add-character')
    expect(wrapper.findAll('[data-testid="character"]')).toHaveLength(LIBRARY_LIMITS.partyCharacters)
    expect(disabled(wrapper, 'add-character')).toBe(true)
    expect(wrapper.get('[data-testid="character-limit"]').text()).toContain(String(LIBRARY_LIMITS.partyCharacters))
    wrapper.unmount()
    seed({ creatures: [], parties: Array.from({ length: LIBRARY_LIMITS.parties }, (_, i) => ({ ...heroes, id: `p${i}` })) })
    const full = await mount()
    expect(disabled(full, 'new-party')).toBe(true)
    expect(full.find('[data-testid="party-limit"]').exists()).toBe(true)
  })
})

describe('LibraryPanel backup', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('exports the library of the system', async () => {
    const files: string[] = []
    Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { files.push(this.download) })
    const wrapper = await mount()
    await click(wrapper, 'library-export')
    expect(files).toEqual([`library-${SYSTEM}.json`])
  })

  it('merges a file and reports added and skipped entries', async () => {
    seed({ creatures: [goblin], parties: [] })
    const wrapper = await mount()
    await importFile(wrapper, libraryFile({ creatures: [goblin, ogre], parties: [heroes] }))
    expect(wrapper.find('[data-testid="library-confirm"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="library-result"]').text()).toBe('Import finished. Added: 1 creature, 1 party. Skipped: 1 creature, 0 parties.')
    expect(names(wrapper, 'creature-entry')).toEqual(['Goblin', 'Ogre'])
    await click(wrapper, 'library-dismiss')
    expect(wrapper.find('[data-testid="library-result"]').exists()).toBe(false)
  })

  it('shows localized errors for a bad file or another system', async () => {
    seed({ creatures: [goblin], parties: [] })
    const wrapper = await mount('/es')
    await importFile(wrapper, 'not json')
    expect(wrapper.get('[data-testid="library-error"]').text()).toBe('No se pudo importar ese archivo. Tu biblioteca no ha cambiado.')
    expect(wrapper.get('[data-testid="library-error"]').attributes('role')).toBe('alert')
    await importFile(wrapper, libraryFile({ creatures: [ogre], parties: [] }, 'homebrew'))
    expect(wrapper.get('[data-testid="library-error"]').text()).toContain('(homebrew)')
    expect(stored().creatures).toEqual([goblin])
  })

  it('replaces only after confirmation', async () => {
    seed({ creatures: [goblin], parties: [] })
    const wrapper = await mount()
    await wrapper.get('input[value="replace"]').setValue()
    const file = libraryFile({ creatures: [ogre], parties: [] })
    await importFile(wrapper, file)
    expect(wrapper.get('[data-testid="library-confirm"]').text()).toContain('backup.json')
    expect(stored().creatures).toEqual([goblin])
    await click(wrapper, 'library-confirm-cancel')
    expect(stored().creatures).toEqual([goblin])
    await importFile(wrapper, file)
    await click(wrapper, 'library-confirm-ok')
    await settle()
    expect(stored().creatures).toEqual([ogre])
    expect(wrapper.get('[data-testid="library-result"]').text()).toBe('Library replaced. It now has: 1 creature, 0 parties.')
  })

  it('deletes everything only after confirmation', async () => {
    const wrapper = await mount()
    expect(disabled(wrapper, 'library-clear')).toBe(true)
    wrapper.unmount()
    seed({ creatures: [goblin], parties: [heroes] })
    const filled = await mount()
    await click(filled, 'library-clear')
    await click(filled, 'library-confirm-cancel')
    expect(stored().creatures).toHaveLength(1)
    await click(filled, 'library-clear')
    await click(filled, 'library-confirm-ok')
    expect(window.localStorage.getItem(KEY)).toBeNull()
    expect(names(filled, 'creature-entry')).toEqual([])
    expect(filled.get('[data-testid="library-result"]').text()).toBe('Library deleted.')
  })
})
