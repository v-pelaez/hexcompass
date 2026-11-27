<script setup lang="ts">
import { TOOLS } from '~~/core/routes/tools'
import type { EncounterRules } from '~~/core/encounter'
import type { Bestiary } from '~~/core/validation/schemas/bestiary'
import type { SystemSummary } from '~/utils/systems'

definePageMeta({
  i18n: { paths: { en: '/[system]/encounter-difficulty', es: '/[system]/dificultad-de-encuentro' } },
})

interface EncounterProfile extends SystemSummary { encounter?: EncounterRules }

const modules = import.meta.glob<EncounterProfile>('~~/data/systems/*.json', { eager: true, import: 'default' })
// Solo los perfiles con bloque `encounter` tienen esta página
const profiles = Object.values(modules).filter(profile => profile.encounter !== undefined).sort((a, b) => a.id.localeCompare(b.id))

// Bestiarios de data/bestiary: cada uno declara los sistemas a los que sirve (campo "systems")
const bestiaryModules = import.meta.glob<Bestiary>('~~/data/bestiary/*.json', { eager: true, import: 'default' })
const bestiaries = Object.values(bestiaryModules)

const route = useRoute()
const { locale } = useI18n()
const profile = profiles.find(item => item.id === route.params.system)
if (!profile?.encounter) throw createError({ statusCode: 404, statusMessage: 'Not found', fatal: true })

// Criaturas del sistema actual; vacío si ningún bestiario lo sirve (entonces no hay buscador)
const creatures = bestiaries.filter(bestiary => bestiary.systems.includes(profile.id)).flatMap(bestiary => bestiary.creatures)

usePageSeo({ titleKey: 'tools.encounterDifficulty.name', descriptionKey: 'tools.encounterDifficulty.description' })

function changeSystem(id: string) {
  const lang = locale.value === 'es' ? 'es' : 'en'
  const slug = TOOLS.find(tool => tool.id === 'encounter')!.slugs[lang]
  return navigateTo(`${lang === 'en' ? '' : '/es'}/${id}/${slug}`)
}
</script>

<template>
  <EncounterCalculator
    :key="profile.id"
    :system-id="profile.id"
    :rules="profile.encounter!"
    :creatures="creatures"
    :systems="profiles"
    @update:system-id="changeSystem"
  />
</template>
