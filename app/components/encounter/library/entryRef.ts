// A library entry handed to the encounter: to add it, or while it is being dragged
export type EntryKind = 'character' | 'party' | 'creature'
export interface EntryRef { kind: EntryKind, id: string }

// Where each kind of entry may be dropped
export const dropSide = (kind: EntryKind): 'party' | 'enemies' => kind === 'creature' ? 'enemies' : 'party'
