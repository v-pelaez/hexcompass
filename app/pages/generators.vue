<script setup lang="ts">
definePageMeta({
  i18n: { paths: { en: '/table-generators', es: '/generadores-de-tablas' } },
})

usePageSeo({ titleKey: 'tools.tableGenerators.seo.title', descriptionKey: 'tools.tableGenerators.seo.description' })
</script>

<template>
  <GeneratorsPanel />
</template>
