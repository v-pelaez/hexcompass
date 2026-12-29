<script setup lang="ts">
import { travelProfiles } from '~/utils/travelProfiles'

definePageMeta({
  i18n: { paths: { en: '/[system]/travel-calculator', es: '/[system]/calculadora-de-viaje' } },
})

const route = useRoute()
const systemId = computed(() => String(route.params.system))

// The page only exists for profiles with a travel block
if (!travelProfiles.some(item => item.id === systemId.value)) {
  throw createError({ statusCode: 404, statusMessage: 'Not Found', fatal: true })
}

usePageSeo({
  titleKey: 'tools.travelSupplies.seo.fallbackTitle',
  descriptionKey: 'tools.travelSupplies.seo.fallbackDescription',
  toolKey: 'travelSupplies',
  systemId,
})
</script>

<template>
  <TravelPlanner :key="systemId" :system-id="systemId" />
</template>
