<script setup lang="ts">
definePageMeta({
  i18n: { paths: { en: '/progress-clocks', es: '/relojes-de-progreso' } },
})

usePageSeo({ titleKey: 'tools.progressClocks.seo.title', descriptionKey: 'tools.progressClocks.seo.description' })
</script>

<template>
  <ClocksBoard />
</template>
