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
const hero = { id: 'h', name: 'Ana', level: 3, note: 'Wizard of the north' }
const heroes = { id: 'p', name: 'Heroes', characters: [{ id: 'c1', name: 'Ana', className: 'Wizard', level: 3 }] }
const names = (wrapper: Wrapper, entry: string) => wrapper.findAll(`[data-testid="${entry}"] [data-testid="entry-name"]`).map(item => item.text())
const click = (wrapper: Wrapper, id: string) => wrapper.get(`[data-testid="${id}"]`).trigger('click')
const openTab = (wrapper: Wrapper, id: 'characters' | 'parties' | 'creatures') => click(wrapper, `tab-${id}`)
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
    await openTab(wrapper, 'creatures')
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
    await openTab(wrapper, 'creatures')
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
    await openTab(wrapper, 'creatures')
    await click(wrapper, 'edit-creature')
    await wrapper.get('#lib-creature-name').setValue('Other')
    await wrapper.get('[data-testid="creature-form"]').trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[data-testid="creature-form"]').exists()).toBe(false)
    expect(stored().creatures).toEqual([goblin])
  })

  it('blocks saving with too many or too long tags', async () => {
    const wrapper = await mount()
    await openTab(wrapper, 'creatures')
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
    await wrapper.get('#lib-search-creatures').setValue('ogr')
    expect(names(wrapper, 'creature-entry')).toEqual(['Ogre'])
    await wrapper.get('#lib-search-creatures').setValue('FOREST')
    expect(names(wrapper, 'creature-entry')).toEqual(['Goblin'])
    await wrapper.get('#lib-search-creatures').setValue('dragon')
    expect(names(wrapper, 'creature-entry')).toEqual([])
    expect(wrapper.find('[data-testid="no-matches"]').exists()).toBe(true)
  })

  it('disables the add button when the library is full', async () => {
    seed({ creatures: Array.from({ length: LIBRARY_LIMITS.creatures }, (_, i) => ({ ...goblin, id: `id${i}` })), parties: [] })
    const wrapper = await mount()
    await openTab(wrapper, 'creatures')
    expect(disabled(wrapper, 'new-creature')).toBe(true)
    expect(wrapper.get('[data-testid="creature-limit"]').text()).toContain(String(LIBRARY_LIMITS.creatures))
  })
})

describe('LibraryPanel parties', () => {
  beforeEach(() => window.localStorage.clear())

  it('creates a party with optional name and class, and shows the class note', async () => {
    const wrapper = await mount()
    await click(wrapper, 'tab-parties')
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
    expect(wrapper.get('[data-testid="party-entry"] [data-testid="entry-meta"]').text()).toBe('2 characters · level 4')
    expect(stored().parties[0]!.characters.map(({ id: _id, ...rest }) => rest)).toEqual([{ name: 'Ana', className: 'Wizard', level: 4 }, { level: 4 }])
  })

  it('edits a party, removing a character, and deletes it', async () => {
    seed({ creatures: [], parties: [{ ...heroes, characters: [...heroes.characters, { id: 'c2', level: 5 }] }] })
    const wrapper = await mount()
    await openTab(wrapper, 'parties')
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
    await openTab(wrapper, 'parties')
    await click(wrapper, 'new-party')
    for (let i = 1; i < LIBRARY_LIMITS.partyCharacters; i++) await click(wrapper, 'add-character')
    expect(wrapper.findAll('[data-testid="character"]')).toHaveLength(LIBRARY_LIMITS.partyCharacters)
    expect(disabled(wrapper, 'add-character')).toBe(true)
    expect(wrapper.get('[data-testid="character-limit"]').text()).toContain(String(LIBRARY_LIMITS.partyCharacters))
    wrapper.unmount()
    seed({ creatures: [], parties: Array.from({ length: LIBRARY_LIMITS.parties }, (_, i) => ({ ...heroes, id: `p${i}` })) })
    const full = await mount()
    await openTab(full, 'parties')
    expect(disabled(full, 'new-party')).toBe(true)
    expect(full.find('[data-testid="party-limit"]').exists()).toBe(true)
  })
})

describe('LibraryPanel tabs', () => {
  beforeEach(() => window.localStorage.clear())

  it('shows three icon tabs without counts, on characters first', async () => {
    seed({ creatures: [goblin, ogre], parties: [heroes] })
    const wrapper = await mount()
    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs.map(tab => tab.text())).toEqual(['Characters', 'Parties', 'Creatures'])
    for (const tab of tabs) expect(tab.find('svg').exists()).toBe(true)
    expect(tabs.map(tab => tab.attributes('aria-selected'))).toEqual(['true', 'false', 'false'])
    expect(wrapper.get('[data-testid="library-characters"]').attributes('style') ?? '').not.toContain('display: none')
    expect(wrapper.get('[data-testid="library-creatures"]').attributes('style')).toContain('display: none')
    await openTab(wrapper, 'creatures')
    expect(wrapper.get('[data-testid="tab-creatures"]').attributes('aria-selected')).toBe('true')
    expect(wrapper.get('[data-testid="library-creatures"]').attributes('style') ?? '').not.toContain('display: none')
    expect(wrapper.find('[data-testid="new-character"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="new-creature"]').text()).toBe('New creature')
  })

  it('moves between tabs with the arrow keys', async () => {
    const wrapper = await mount()
    await wrapper.get('[data-testid="tab-characters"]').trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.get('[data-testid="tab-parties"]').attributes('aria-selected')).toBe('true')
    await wrapper.get('[data-testid="tab-parties"]').trigger('keydown', { key: 'ArrowLeft' })
    await wrapper.get('[data-testid="tab-characters"]').trigger('keydown', { key: 'ArrowLeft' })
    expect(wrapper.get('[data-testid="tab-creatures"]').attributes('aria-selected')).toBe('true')
  })

  it('shows an empty state with the create button on every tab', async () => {
    const wrapper = await mount()
    expect(wrapper.get('[data-testid="no-characters"]').text()).toContain('No characters yet')
    expect(wrapper.find('[data-testid="new-character"]').exists()).toBe(true)
    await openTab(wrapper, 'parties')
    expect(wrapper.get('[data-testid="no-parties"]').text()).toContain('No parties yet')
    expect(wrapper.find('[data-testid="new-party"]').exists()).toBe(true)
    await openTab(wrapper, 'creatures')
    expect(wrapper.get('[data-testid="no-creatures"]').text()).toContain('No creatures yet')
    expect(wrapper.find('[data-testid="new-creature"]').exists()).toBe(true)
  })

  it('searches parties by name or character', async () => {
    seed({ creatures: [], parties: [heroes, { id: 'q', name: 'Villains', characters: [{ id: 'c9', name: 'Zed', level: 7 }] }] })
    const wrapper = await mount()
    await openTab(wrapper, 'parties')
    expect(wrapper.findAll('[data-testid="party-entry"] [data-testid="entry-meta"]').map(item => item.text())).toEqual(['1 character · level 3', '1 character · level 7'])
    await wrapper.get('#lib-search-parties').setValue('zed')
    expect(names(wrapper, 'party-entry')).toEqual(['Villains'])
    await wrapper.get('#lib-search-parties').setValue('hero')
    expect(names(wrapper, 'party-entry')).toEqual(['Heroes'])
  })

  it('has icon buttons to export and import with names and tooltips', async () => {
    const wrapper = await mount()
    for (const id of ['library-export', 'library-import']) {
      const button = wrapper.get(`[data-testid="${id}"]`)
      expect(button.attributes('aria-label')).toBeTruthy()
      expect(button.attributes('title')).toBe(button.attributes('aria-label'))
    }
  })
})

describe('LibraryPanel characters', () => {
  const seedCharacters = (characters: unknown[]) => window.localStorage.setItem(KEY, JSON.stringify({ version: 2, systemId: SYSTEM, data: { creatures: [], parties: [], characters } }))
  beforeEach(() => window.localStorage.clear())

  it('creates a character with a level and a note', async () => {
    const wrapper = await mount()
    await click(wrapper, 'new-character')
    expect(disabled(wrapper, 'character-save')).toBe(true)
    await wrapper.get('#lib-saved-char-name').setValue('  Ana ')
    await wrapper.get('#lib-saved-char-level').setValue('99')
    expect((wrapper.get('#lib-saved-char-level').element as HTMLInputElement).value).toBe(String(LIBRARY_LIMITS.maxLevel))
    await wrapper.get('#lib-saved-char-level').setValue('4')
    await wrapper.get('#lib-saved-char-note').setValue('Wizard')
    await wrapper.get('[data-testid="character-form"]').trigger('submit')
    expect(wrapper.find('[data-testid="character-form"]').exists()).toBe(false)
    expect(names(wrapper, 'character-entry')).toEqual(['Ana'])
    expect(wrapper.get('[data-testid="character-entry"] [data-testid="entry-meta"]').text()).toBe('level 4 · Wizard')
    expect(stored().characters).toEqual([expect.objectContaining({ name: 'Ana', level: 4, note: 'Wizard' })])
  })

  it('gives the focus to the visible add button after saving following a tab switch', async () => {
    const wrapper = await mountSuspended(Host, { route: '/', attachTo: document.body })
    await click(wrapper, 'new-character')
    await openTab(wrapper, 'parties')
    await openTab(wrapper, 'characters')
    await wrapper.get('#lib-saved-char-name').setValue('Bo')
    await wrapper.get('[data-testid="character-form"]').trigger('submit')
    await nextTick()
    expect(document.activeElement).toBe(wrapper.get('[data-testid="new-character"]').element)
    wrapper.unmount()
  })

  it('saves a character without a note', async () => {
    const wrapper = await mount()
    await click(wrapper, 'new-character')
    await wrapper.get('#lib-saved-char-name').setValue('Bo')
    await wrapper.get('[data-testid="character-form"]').trigger('submit')
    expect(stored().characters[0]).not.toHaveProperty('note')
    expect(wrapper.get('[data-testid="entry-meta"]').text()).toBe('level 1')
  })

  it('edits a character and cancelling changes nothing', async () => {
    seedCharacters([hero])
    const wrapper = await mount()
    await click(wrapper, 'edit-character')
    expect((wrapper.get('#lib-saved-char-name').element as HTMLInputElement).value).toBe('Ana')
    await wrapper.get('#lib-saved-char-name').setValue('Other')
    await wrapper.get('[data-testid="character-form"]').trigger('keydown', { key: 'Escape' })
    expect(stored().characters).toEqual([hero])
    await click(wrapper, 'edit-character')
    await wrapper.get('#lib-saved-char-name').setValue('Ana the Wise')
    await wrapper.get('#lib-saved-char-level').setValue('5')
    await wrapper.get('#lib-saved-char-note').setValue('')
    await wrapper.get('[data-testid="character-form"]').trigger('submit')
    expect(stored().characters).toEqual([{ id: 'h', name: 'Ana the Wise', level: 5 }])
  })

  it('searches by name or note and deletes', async () => {
    seedCharacters([hero, { id: 'k', name: 'Kor', level: 2, note: 'Barbarian' }])
    const wrapper = await mount()
    expect(wrapper.get('[data-testid="delete-character"]').attributes('aria-label')).toBe('Delete Ana')
    await wrapper.get('#lib-search-characters').setValue('barb')
    expect(names(wrapper, 'character-entry')).toEqual(['Kor'])
    await wrapper.get('#lib-search-characters').setValue('nobody')
    expect(wrapper.find('[data-testid="no-matches"]').exists()).toBe(true)
    await wrapper.get('#lib-search-characters').setValue('')
    await click(wrapper, 'delete-character')
    expect(names(wrapper, 'character-entry')).toEqual(['Kor'])
    expect(stored().characters).toEqual([{ id: 'k', name: 'Kor', level: 2, note: 'Barbarian' }])
  })

  it('disables the create button when the characters are full', async () => {
    seedCharacters(Array.from({ length: LIBRARY_LIMITS.characters }, (_, i) => ({ ...hero, id: `h${i}` })))
    const wrapper = await mount()
    expect(disabled(wrapper, 'new-character')).toBe(true)
    expect(wrapper.get('[data-testid="character-limit"]').text()).toContain(String(LIBRARY_LIMITS.characters))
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
    expect(wrapper.get('[data-testid="library-result"]').text()).toBe('Import finished. Added: 0 characters, 1 creature, 1 party. Skipped: 0 characters, 1 creature, 0 parties.')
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
    expect(wrapper.get('[data-testid="library-result"]').text()).toBe('Library replaced. It now has: 0 characters, 1 creature, 0 parties.')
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

describe('LibraryPanel add and drag', () => {
  beforeEach(() => window.localStorage.clear())

  it('emits the entry to add from the button of each kind, named for its destination', async () => {
    seed({ characters: [hero], creatures: [goblin], parties: [heroes] } as OldLibrary)
    const wrapper = await mount()
    const panel = wrapper.findComponent(LibraryPanel)
    await wrapper.get('[aria-label="Add to party: Ana"]').trigger('click')
    await openTab(wrapper, 'parties')
    await wrapper.get('[aria-label="Add to party: Heroes"]').trigger('click')
    await openTab(wrapper, 'creatures')
    await wrapper.get('[aria-label="Add to enemies: Goblin"]').trigger('click')
    expect(panel.emitted('add')).toEqual([[{ kind: 'character', id: 'h' }], [{ kind: 'party', id: 'p' }], [{ kind: 'creature', id: 'g' }]])
  })

  it('reports the entry being dragged until the drag ends', async () => {
    seed({ characters: [hero], creatures: [], parties: [] } as OldLibrary)
    const wrapper = await mount()
    const panel = wrapper.findComponent(LibraryPanel)
    await wrapper.get('[data-testid="character-row"]').trigger('dragstart')
    await wrapper.get('[data-testid="character-row"]').trigger('dragend')
    expect(panel.emitted('drag')).toEqual([[{ kind: 'character', id: 'h' }], [null]])
  })
})
