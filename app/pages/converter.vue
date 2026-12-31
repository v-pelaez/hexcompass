<script setup lang="ts">
definePageMeta({
  i18n: { paths: { en: '/scale-converter', es: '/conversor-de-escala' } },
})

usePageSeo({ titleKey: 'tools.scaleConverter.seo.title', descriptionKey: 'tools.scaleConverter.seo.description' })
</script>

<template>
  <ScaleConverterPanel />
</template>
