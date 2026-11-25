<script setup lang="ts">
definePageMeta({
  i18n: { paths: { en: '/table-generators', es: '/generadores-de-tablas' } },
})

usePageSeo({ titleKey: 'tools.tableGenerators.name', descriptionKey: 'tools.tableGenerators.description' })
</script>

<template>
  <GeneratorsPanel />
</template>
