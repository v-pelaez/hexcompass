import type { SystemSummary } from '~/utils/systems'
import type { SystemProfile } from '~~/core/validation'
import type { TravelRules } from '~~/core/validation/schemas/system-profile'

// Perfiles con bloque de viaje, leídos de data/systems en tiempo de compilación
export interface TravelProfile {
  id: string
  names: { en: string, es?: string }
  attribution?: SystemSummary['attribution']
  travel: TravelRules
}

const modules = import.meta.glob<SystemProfile>('~~/data/systems/*.json', { eager: true, import: 'default' })

export const travelProfiles: TravelProfile[] = Object.values(modules)
  .flatMap(profile => profile.travel ? [{ id: profile.id, names: profile.names, attribution: profile.attribution as SystemSummary['attribution'], travel: profile.travel }] : [])
  .sort((a, b) => a.id.localeCompare(b.id))

// Solo el perfil agnóstico permite editar ritmos, terrenos y raciones
export const EDITABLE_TRAVEL_SYSTEM = 'agnostic'
