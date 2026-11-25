<script setup lang="ts">
definePageMeta({
  i18n: { paths: { en: '/dice-roller', es: '/tirador-de-dados' } },
})

usePageSeo({ titleKey: 'tools.diceRoller.name', descriptionKey: 'tools.diceRoller.description' })
</script>

<template>
  <DiceRoller />
</template>
