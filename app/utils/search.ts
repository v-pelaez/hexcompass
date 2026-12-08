export interface SearchOption {
  id: string
  label: string
  detail?: string
  icon?: string
}

export interface SearchMatch<T extends SearchOption = SearchOption> {
  option: T
  // Part of the label that matches, as [start, end) over the original label
  range: [number, number] | null
}

export interface SearchResult<T extends SearchOption = SearchOption> {
  matches: SearchMatch<T>[]
  // Total matches, before trimming the list
  total: number
}

/** Lowercase and without accents: "Dragón" -> "dragon". */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

// Normalizes character by character so positions in the normalized text map back to the original
// (so the highlight falls on the real letters even when there are accents).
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
 * Filters by substring, ignoring case and accents. Options that start with
 * the query come first; within each group the original order is kept.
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

/** Splits the label into before / match / after, to highlight it. */
export function splitLabel(label: string, range: [number, number] | null): [string, string, string] {
  if (!range) return [label, '', '']
  return [label.slice(0, range[0]), label.slice(range[0], range[1]), label.slice(range[1])]
}
