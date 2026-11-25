<script setup lang="ts">
definePageMeta({
  i18n: { paths: { en: '/initiative-tracker', es: '/seguimiento-de-iniciativa' } },
})

usePageSeo({ titleKey: 'tools.initiativeConditions.name', descriptionKey: 'tools.initiativeConditions.description' })
</script>

<template>
  <InitiativeTracker />
</template>
