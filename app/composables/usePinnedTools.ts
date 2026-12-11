import { z } from 'zod'
import { readStorage, writeStorage } from '~/composables/useToolState'
import { plannedTools } from '~/utils/plannedTools'
import { PINNED_TOOLS_KEY } from '~/utils/storageKeys'

export const MAX_PINNED_TOOLS = 9

const VERSION = 1

const envelopeSchema = z.object({
  version: z.literal(VERSION),
  data: z.object({ pinned: z.array(z.string()).max(MAX_PINNED_TOOLS) }),
})

export function isPinned(list: readonly string[], toolId: string): boolean {
  return list.includes(toolId)
}

// Removes the tool, or adds it at the end if there is room
export function togglePin(list: readonly string[], toolId: string): string[] {
  if (isPinned(list, toolId)) return list.filter(id => id !== toolId)
  return list.length < MAX_PINNED_TOOLS ? [...list, toolId] : [...list]
}

// Indexes outside the list are clamped to its ends
export function movePin(list: readonly string[], fromIndex: number, toIndex: number): string[] {
  const clamp = (index: number) => Math.max(0, Math.min(index, list.length - 1))
  const next = [...list]
  next.splice(clamp(toIndex), 0, ...next.splice(clamp(fromIndex), 1))
  return next
}

// Keeps only available tools, without duplicates and within the limit
export function sanitizePinned(ids: readonly string[]): string[] {
  const available = new Set(plannedTools.filter(item => item.available).map(item => item.id))
  return [...new Set(ids)].filter(id => available.has(id)).slice(0, MAX_PINNED_TOOLS)
}

// Anything missing or invalid counts as no pinned tools
function parseStored(text: string | null): string[] {
  if (text === null) return []
  try {
    const result = envelopeSchema.safeParse(JSON.parse(text))
    return result.success ? sanitizePinned(result.data.data.pinned) : []
  } catch {
    return []
  }
}

// One storage listener for the whole page, kept while any component uses the store
let consumers = 0
let stopListening: (() => void) | undefined

export function usePinnedTools() {
  const pinned = useState<string[]>('pinned-tools', () => [])
  // Last text seen in storage: the state is replaced only when it changes, so
  // pins kept in memory survive a storage that can't be read or written
  const stored = useState<string | null>('pinned-tools-stored', () => null)

  function refresh() {
    const text = readStorage(PINNED_TOOLS_KEY)
    if (text === stored.value) return
    stored.value = text
    pinned.value = parseStored(text)
  }

  // Applies a change on top of what is stored and saves it
  function update(change: (list: string[]) => string[]) {
    refresh()
    pinned.value = change(pinned.value)
    writeStorage(PINNED_TOOLS_KEY, JSON.stringify({ version: VERSION, data: { pinned: pinned.value } }))
    stored.value = readStorage(PINNED_TOOLS_KEY)
  }

  // A null key means the whole storage was cleared
  function onStorage(event: StorageEvent) {
    if (event.key === PINNED_TOOLS_KEY || event.key === null) refresh()
  }

  // Storage only exists on the client: read on mount so as not to break hydration
  if (getCurrentInstance()) {
    let mounted = false
    onMounted(() => {
      mounted = true
      if (consumers++ > 0) return
      // First user (again): load, or catch up with changes made while nobody listened
      refresh()
      window.addEventListener('storage', onStorage)
      stopListening = () => window.removeEventListener('storage', onStorage)
    })
    onUnmounted(() => {
      if (mounted && --consumers === 0) stopListening?.()
    })
  }

  return {
    // Read-only so that every change goes through toggle or move and is saved
    pinned: readonly(pinned),
    toggle: (toolId: string) => update(list => togglePin(list, toolId)),
    move: (fromIndex: number, toIndex: number) => update(list => movePin(list, fromIndex, toIndex)),
    isPinned: (toolId: string) => isPinned(pinned.value, toolId),
  }
}
