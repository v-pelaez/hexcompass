import type { ZodType } from 'zod'
import { toolStateKey } from '~/utils/storageKeys'

export interface ToolStateOptions<T> {
  // Estado inicial y al restablecer
  defaults: () => T
  // Valida los datos importados y los leídos de localStorage
  schema: ZodType<T>
  // Versión del formato guardado; un archivo de otra versión se rechaza
  version?: number
  // Nombre localizado de lo que se pierde al fallar la importación ("Your current … are unchanged")
  label?: string
}

export type ImportResult = { ok: true } | { ok: false, error: string }

interface Envelope { version: number, data: unknown }

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    // Sin almacenamiento: la herramienta sigue funcionando sin persistir
  }
}

// Estado persistido de una herramienta: { version, data } en localStorage, exportable e importable
export function useToolState<T>(toolId: string, systemId: string | undefined, options: ToolStateOptions<T>) {
  const { t } = useNuxtApp().$i18n
  const key = toolStateKey(toolId, systemId)
  const version = options.version ?? 1
  const data = ref(options.defaults()) as Ref<T>
  const importError = ref<string | null>(null)
  let hydrated = false

  // Interpreta un { version, data } validando con el esquema; undefined si no es válido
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

  // El almacenamiento solo existe en el cliente: se hidrata al montar para no romper la hidratación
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
    try {
      const blob = new Blob([serialize()], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${toolId}${systemId ? `-${systemId}` : ''}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch {
      // Sin descarga disponible: no hay nada que hacer
    }
  }

  // Valida el archivo antes de tocar el estado; si falla devuelve el error localizado y no cambia nada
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
