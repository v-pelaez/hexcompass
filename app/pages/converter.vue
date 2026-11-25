<script setup lang="ts">
definePageMeta({
  i18n: { paths: { en: '/scale-converter', es: '/conversor-de-escala' } },
})

usePageSeo({ titleKey: 'tools.scaleConverter.name', descriptionKey: 'tools.scaleConverter.description' })
</script>

<template>
  <ScaleConverterPanel />
</template>
