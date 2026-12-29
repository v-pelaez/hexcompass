<script setup lang="ts">
import { TOOLS } from '~~/core/routes/tools'
import type { EncounterRules } from '~~/core/encounter'
import type { SystemSummary } from '~/utils/systems'

definePageMeta({
  i18n: { paths: { en: '/[system]/encounter-difficulty', es: '/[system]/dificultad-de-encuentro' } },
})

interface EncounterProfile extends SystemSummary { encounter?: EncounterRules }

const modules = import.meta.glob<EncounterProfile>('~~/data/systems/*.json', { eager: true, import: 'default' })
// Only profiles with an `encounter` block have this page
const profiles = Object.values(modules).filter(profile => profile.encounter !== undefined).sort((a, b) => a.id.localeCompare(b.id))

const route = useRoute()
const { locale } = useI18n()
const profile = profiles.find(item => item.id === route.params.system)
if (!profile?.encounter) throw createError({ statusCode: 404, statusMessage: 'Not found', fatal: true })

usePageSeo({
  titleKey: 'tools.encounterDifficulty.seo.fallbackTitle',
  descriptionKey: 'tools.encounterDifficulty.seo.fallbackDescription',
  toolKey: 'encounterDifficulty',
  systemId: () => profile.id,
})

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
    :systems="profiles"
    @update:system-id="changeSystem"
  />
</template>
