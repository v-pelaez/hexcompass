<script setup lang="ts">
definePageMeta({
  i18n: { paths: { en: '/price-list', es: '/lista-de-precios' } },
})

usePageSeo({ titleKey: 'tools.prices.seo.title', descriptionKey: 'tools.prices.seo.description' })
</script>

<template>
  <PricesCalculator />
</template>
