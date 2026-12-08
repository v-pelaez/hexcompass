import { LEGACY_SYSTEM_IDS } from '~~/core/routes/legacy'
import { TOOLS } from '~~/core/routes/tools'
import { toolStateKey } from '~/utils/storageKeys'

export type MigrationStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

// Moves the state saved under a former profile id to the new id. State already saved under the new
// id wins. A key whose move fails is left where it was, to be retried on the next load
export function migrateStorage(storage: MigrationStorage): void {
  for (const tool of TOOLS) {
    for (const [oldId, newId] of Object.entries(LEGACY_SYSTEM_IDS)) {
      try {
        const oldKey = toolStateKey(tool.id, oldId)
        const stored = storage.getItem(oldKey)
        if (stored === null) continue
        const newKey = toolStateKey(tool.id, newId)
        if (storage.getItem(newKey) === null) storage.setItem(newKey, stored)
        storage.removeItem(oldKey)
      } catch {
        // No storage or no room: the tools keep working
      }
    }
  }
}
