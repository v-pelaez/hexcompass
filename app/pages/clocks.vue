<script setup lang="ts">
definePageMeta({
  i18n: { paths: { en: '/progress-clocks', es: '/relojes-de-progreso' } },
})

usePageSeo({ titleKey: 'tools.progressClocks.name', descriptionKey: 'tools.progressClocks.description' })
</script>

<template>
  <ClocksBoard />
</template>
