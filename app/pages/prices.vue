<script setup lang="ts">
definePageMeta({
  i18n: { paths: { en: '/price-list', es: '/lista-de-precios' } },
})

usePageSeo({ titleKey: 'tools.prices.name', descriptionKey: 'tools.prices.description' })
</script>

<template>
  <PricesCalculator />
</template>
