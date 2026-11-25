// Comprobaciones puras entre archivos de datos; no tocan el sistema de archivos

export interface Issue {
  file: string
  path: string
  message: string
}

export interface DataDoc {
  file: string
  data: unknown
}

export interface IdEntry {
  file: string
  id: string
}

// Formato de error: `<archivo> › <ruta.json>: <mensaje>`
export function formatIssue(issue: Issue): string {
  return `${issue.file} › ${issue.path}: ${issue.message}`
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Identificadores repetidos dentro de un mismo conjunto (p. ej. todos los sistemas)
export function checkUniqueIds(entries: IdEntry[]): Issue[] {
  const seen = new Map<string, string>()
  const issues: Issue[] = []
  for (const entry of entries) {
    const first = seen.get(entry.id)
    if (first === undefined) {
      seen.set(entry.id, entry.file)
    } else {
      issues.push({ file: entry.file, path: 'id', message: `duplicate id "${entry.id}" (already used in ${first})` })
    }
  }
  return issues
}

function joinPath(base: string, key: string | number): string {
  return base === '' ? String(key) : `${base}.${key}`
}

// Busca `systems: [...]` (cada entrada es un id de perfil o "all") y `systemId` en cualquier punto del documento
function collectSystemRefs(value: unknown, path: string, out: { path: string; ref: string; allowAll: boolean }[]): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectSystemRefs(item, joinPath(path, index), out))
    return
  }
  if (!isRecord(value)) return
  for (const [key, child] of Object.entries(value)) {
    const childPath = joinPath(path, key)
    if (key === 'systems' && Array.isArray(child)) {
      child.forEach((ref, index) => {
        if (typeof ref === 'string') out.push({ path: joinPath(childPath, index), ref, allowAll: true })
      })
    } else if (key === 'systemId' && typeof child === 'string') {
      out.push({ path: childPath, ref: child, allowAll: false })
    } else {
      collectSystemRefs(child, childPath, out)
    }
  }
}

export function checkSystemRefs(systemIds: readonly string[], docs: DataDoc[]): Issue[] {
  const known = new Set(systemIds)
  const issues: Issue[] = []
  for (const doc of docs) {
    const refs: { path: string; ref: string; allowAll: boolean }[] = []
    collectSystemRefs(doc.data, '', refs)
    for (const { path, ref, allowAll } of refs) {
      if (known.has(ref) || (allowAll && ref === 'all')) continue
      issues.push({ file: doc.file, path, message: `unknown system "${ref}"` })
    }
  }
  return issues
}

// Aplana un JSON de traducciones a rutas con punto -> texto
export function flattenKeys(value: unknown, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) Object.assign(out, flattenKeys(child, joinPath(prefix, key)))
  } else if (typeof value === 'string') {
    out[prefix] = value
  }
  return out
}

// Las claves deben coincidir en ambos sentidos entre en y es
export function checkLocaleKeyParity(
  en: unknown,
  es: unknown,
  files: { en: string; es: string } = { en: 'i18n/locales/en.json', es: 'i18n/locales/es.json' },
): Issue[] {
  const enKeys = flattenKeys(en)
  const esKeys = flattenKeys(es)
  const issues: Issue[] = []
  for (const key of Object.keys(enKeys)) {
    if (!(key in esKeys)) issues.push({ file: files.es, path: key, message: `key exists in en.json but is missing here` })
  }
  for (const key of Object.keys(esKeys)) {
    if (!(key in enKeys)) issues.push({ file: files.en, path: key, message: `key exists in es.json but is missing here` })
  }
  return issues
}

// El id de cada archivo de datos debe coincidir con su nombre (sin la extensión .json)
export function checkIdMatchesFilename(docs: DataDoc[]): Issue[] {
  const issues: Issue[] = []
  for (const doc of docs) {
    if (!isRecord(doc.data) || typeof doc.data.id !== 'string') continue
    const name = (doc.file.split('/').pop() ?? doc.file).replace(/\.json$/, '')
    if (doc.data.id !== name) {
      issues.push({ file: doc.file, path: 'id', message: `id "${doc.data.id}" must match the file name "${name}"` })
    }
  }
  return issues
}

// Los generatorIds de los presets deben apuntar a generadores existentes
export function checkGeneratorRefs(generatorIds: readonly string[], presets: DataDoc[]): Issue[] {
  const known = new Set(generatorIds)
  const issues: Issue[] = []
  for (const preset of presets) {
    if (!isRecord(preset.data) || !Array.isArray(preset.data.generatorIds)) continue
    preset.data.generatorIds.forEach((ref, index) => {
      if (typeof ref === 'string' && !known.has(ref)) {
        issues.push({ file: preset.file, path: `generatorIds[${index}]`, message: `unknown generator "${ref}"` })
      }
    })
  }
  return issues
}

// Los generatorId de cada campo de receta deben apuntar a generadores existentes
export function checkRecipeRefs(generatorIds: readonly string[], recipes: DataDoc[]): Issue[] {
  const known = new Set(generatorIds)
  const issues: Issue[] = []
  for (const recipe of recipes) {
    if (!isRecord(recipe.data) || !Array.isArray(recipe.data.fields)) continue
    recipe.data.fields.forEach((field, index) => {
      if (isRecord(field) && typeof field.generatorId === 'string' && !known.has(field.generatorId)) {
        issues.push({ file: recipe.file, path: `fields.${index}.generatorId`, message: `unknown generator "${field.generatorId}"` })
      }
    })
  }
  return issues
}
