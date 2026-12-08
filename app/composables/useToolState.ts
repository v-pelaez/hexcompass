import type { ZodType } from 'zod'
import { toolStateKey } from '~/utils/storageKeys'

export interface ToolStateOptions<T> {
  // Initial state, also used on reset
  defaults: () => T
  // Validates imported data and data read from localStorage
  schema: ZodType<T>
  // Version of the saved format; a file with another version is rejected
  version?: number
  // Localized name of what is affected when an import fails ("Your current … are unchanged")
  label?: string
}

export type ImportResult = { ok: true } | { ok: false, error: string }

interface Envelope { version: number, data: unknown }

// Storage and download helpers, shared with the other persisted stores
export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    // No storage: the tool keeps working without persisting
  }
}

export function downloadJson(filename: string, content: string): void {
  try {
    const blob = new Blob([content], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  } catch {
    // Download unavailable: nothing to do
  }
}

// Persisted state of a tool: { version, data } in localStorage, exportable and importable
export function useToolState<T>(toolId: string, systemId: string | undefined, options: ToolStateOptions<T>) {
  const { t } = useNuxtApp().$i18n
  const key = toolStateKey(toolId, systemId)
  const version = options.version ?? 1
  const data = ref(options.defaults()) as Ref<T>
  const importError = ref<string | null>(null)
  let hydrated = false

  // Parses a { version, data } object, validating with the schema; undefined if not valid
  function parse(text: string): T | undefined {
    try {
      const envelope = JSON.parse(text) as Envelope | null
      if (envelope === null || typeof envelope !== 'object' || envelope.version !== version) return undefined
      const result = options.schema.safeParse(envelope.data)
      return result.success ? result.data : undefined
    } catch {
      return undefined
    }
  }

  function serialize(): string {
    return JSON.stringify({ version, data: data.value } satisfies Envelope)
  }

  function persist() {
    if (hydrated) writeStorage(key, serialize())
  }

  // Storage only exists on the client: hydrate on mount so as not to break hydration
  function hydrate() {
    const stored = readStorage(key)
    const parsed = stored === null ? undefined : parse(stored)
    if (parsed !== undefined) data.value = parsed
    hydrated = true
  }

  if (import.meta.client) {
    if (getCurrentInstance()) onMounted(hydrate)
    else hydrate()
  }
  watch(data, persist, { deep: true })

  function exportJson(): void {
    downloadJson(`${toolId}${systemId ? `-${systemId}` : ''}.json`, serialize())
  }

  // Validates the file before touching the state; on failure returns the localized error and changes nothing
  async function importJson(file: Blob): Promise<ImportResult> {
    let parsed: T | undefined
    try {
      parsed = parse(await file.text())
    } catch {
      parsed = undefined
    }
    if (parsed === undefined) {
      const error = t('toolPage.importError', { what: options.label ?? t('toolPage.defaultWhat') })
      importError.value = error
      return { ok: false, error }
    }
    importError.value = null
    data.value = parsed
    hydrated = true
    persist()
    return { ok: true }
  }

  function reset(): void {
    importError.value = null
    data.value = options.defaults()
    hydrated = true
    writeStorage(key, null)
  }

  function dismissImportError(): void {
    importError.value = null
  }

  return { version, data, importError, exportJson, importJson, reset, dismissImportError }
}
