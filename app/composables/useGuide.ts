import { z } from 'zod'
import { readStorage, writeStorage } from '~/composables/useToolState'
import { GUIDE_KEY } from '~/utils/storageKeys'

const VERSION = 1

const envelopeSchema = z.object({
  version: z.literal(VERSION),
  data: z.object({ enabled: z.boolean() }),
})

// Anything missing or invalid counts as the default: the guide is on
export function parseGuide(text: string | null): boolean {
  if (text === null) return true
  try {
    const result = envelopeSchema.safeParse(JSON.parse(text))
    return result.success ? result.data.data.enabled : true
  } catch {
    return true
  }
}

// On the server (and until mounted) the guide counts as off, so a visitor who turned it
// off never sees hints flash in; a visitor with it on sees them once the choice is read
export function useGuide() {
  const enabled = useState<boolean>('guide-enabled', () => true)
  const ready = useState<boolean>('guide-ready', () => false)

  function refresh() {
    enabled.value = parseGuide(readStorage(GUIDE_KEY))
    ready.value = true
  }

  function set(value: boolean) {
    enabled.value = value
    ready.value = true
    writeStorage(GUIDE_KEY, JSON.stringify({ version: VERSION, data: { enabled: value } }))
  }

  // A null key means the whole storage was cleared
  function onStorage(event: StorageEvent) {
    if (event.key === GUIDE_KEY || event.key === null) refresh()
  }

  // Storage only exists on the client: read on mount so as not to break hydration
  if (getCurrentInstance()) {
    onMounted(() => {
      refresh()
      window.addEventListener('storage', onStorage)
    })
    onUnmounted(() => window.removeEventListener('storage', onStorage))
  }

  return {
    // Whether hints should be shown right now
    active: computed(() => ready.value && enabled.value),
    set,
    toggle: () => set(!(ready.value && enabled.value)),
  }
}
