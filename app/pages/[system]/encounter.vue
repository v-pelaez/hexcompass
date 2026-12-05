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
// Only profiles with an `encounter` block have this page
const profiles = Object.values(modules).filter(profile => profile.encounter !== undefined).sort((a, b) => a.id.localeCompare(b.id))

// Bestiaries in data/bestiary: each one declares the systems it serves (the "systems" field)
const bestiaryModules = import.meta.glob<Bestiary>('~~/data/bestiary/*.json', { eager: true, import: 'default' })
const bestiaries = Object.values(bestiaryModules)

const route = useRoute()
const { locale } = useI18n()
const profile = profiles.find(item => item.id === route.params.system)
if (!profile?.encounter) throw createError({ statusCode: 404, statusMessage: 'Not found', fatal: true })

// Creatures of the current system; empty if no bestiary serves it (then there is no search box)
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
