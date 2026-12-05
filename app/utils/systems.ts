import type { Attribution } from '~~/core/validation/schemas/system-profile'

// System profiles read from data/systems at build time
export interface SystemSummary {
  id: string
  names: { en: string, es?: string }
  attribution?: Attribution
}

const modules = import.meta.glob<SystemSummary>('~~/data/systems/*.json', { eager: true, import: 'default' })

export const systems: SystemSummary[] = Object.values(modules).sort((a, b) => a.id.localeCompare(b.id))
