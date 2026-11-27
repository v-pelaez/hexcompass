export interface SearchOption {
  id: string
  label: string
  detail?: string
  icon?: string
}

export interface SearchMatch<T extends SearchOption = SearchOption> {
  option: T
  // Trozo de la etiqueta que coincide, como [inicio, fin) sobre la etiqueta original
  range: [number, number] | null
}

export interface SearchResult<T extends SearchOption = SearchOption> {
  matches: SearchMatch<T>[]
  // Coincidencias totales, antes de recortar la lista
  total: number
}

/** Minúsculas y sin acentos: "Dragón" -> "dragon". */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

// Normaliza carácter a carácter para poder volver del texto normalizado al original
// (así el resaltado cae sobre las letras reales aunque haya acentos).
function normalizeWithMap(text: string): { norm: string, map: number[] } {
  let norm = ''
  const map: number[] = []
  let index = 0
  for (const char of text) {
    const piece = normalize(char)
    for (let i = 0; i < piece.length; i++) map.push(index)
    norm += piece
    index += char.length
  }
  map.push(index)
  return { norm, map }
}

/**
 * Filtra por subcadena sin distinguir mayúsculas ni acentos. Los que empiezan
 * por la consulta van primero; dentro de cada grupo se conserva el orden original.
 */
export function searchOptions<T extends SearchOption>(options: readonly T[], query: string, limit = 50): SearchResult<T> {
  const q = normalize(query.trim())
  if (!q) {
    return { matches: options.slice(0, limit).map(option => ({ option, range: null })), total: options.length }
  }
  const prefix: SearchMatch<T>[] = []
  const inner: SearchMatch<T>[] = []
  for (const option of options) {
    const { norm, map } = normalizeWithMap(option.label)
    const at = norm.indexOf(q)
    if (at === -1) continue
    const range: [number, number] = [map[at]!, map[at + q.length]!]
    ;(at === 0 ? prefix : inner).push({ option, range })
  }
  const all = [...prefix, ...inner]
  return { matches: all.slice(0, limit), total: all.length }
}

/** Parte la etiqueta en antes / coincidencia / después para resaltarla. */
export function splitLabel(label: string, range: [number, number] | null): [string, string, string] {
  if (!range) return [label, '', '']
  return [label.slice(0, range[0]), label.slice(range[0], range[1]), label.slice(range[1])]
}
