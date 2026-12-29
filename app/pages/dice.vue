<script setup lang="ts">
definePageMeta({
  i18n: { paths: { en: '/dice-roller', es: '/tirador-de-dados' } },
})

usePageSeo({ titleKey: 'tools.diceRoller.seo.title', descriptionKey: 'tools.diceRoller.seo.description' })
</script>

<template>
  <DiceRoller />
</template>
