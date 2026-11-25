<script setup lang="ts">
import { travelProfiles } from '~/utils/travelProfiles'

definePageMeta({
  i18n: { paths: { en: '/[system]/travel-calculator', es: '/[system]/calculadora-de-viaje' } },
})

const route = useRoute()
const systemId = computed(() => String(route.params.system))

// La página solo existe para los perfiles con bloque de viaje
if (!travelProfiles.some(item => item.id === systemId.value)) {
  throw createError({ statusCode: 404, statusMessage: 'Not Found', fatal: true })
}

usePageSeo({ titleKey: 'tools.travelSupplies.name', descriptionKey: 'tools.travelSupplies.description' })
</script>

<template>
  <TravelPlanner :key="systemId" :system-id="systemId" />
</template>
