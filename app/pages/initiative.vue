<script setup lang="ts">
definePageMeta({
  i18n: { paths: { en: '/initiative-tracker', es: '/seguimiento-de-iniciativa' } },
})

usePageSeo({ titleKey: 'tools.initiativeConditions.seo.title', descriptionKey: 'tools.initiativeConditions.seo.description' })
</script>

<template>
  <InitiativeTracker />
</template>
