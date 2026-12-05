// Former profile ids and the ids that replace them. Only used to keep old links and saved state working
export const LEGACY_SYSTEM_IDS: Readonly<Record<string, string>> = {
  'dnd5e-2014': '5e-2014',
  'dnd5e-2024': '5e-2024',
}

export interface LegacyRedirect {
  // Both relative to the base path, like the tool routes
  from: string
  to: string
}

// One redirect per former path of every generated tool route, so a language that is not published gets none
export function buildLegacyRedirects(routes: readonly { systemId: string, path: string }[]): LegacyRedirect[] {
  return Object.entries(LEGACY_SYSTEM_IDS).flatMap(([oldId, newId]) => routes
    .filter((route) => route.systemId === newId)
    .map((route) => ({ from: route.path.replace(`/${newId}/`, `/${oldId}/`), to: route.path })))
}
