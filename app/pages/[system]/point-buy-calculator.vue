<script setup lang="ts">
import { pointBuyProfiles } from '~/components/pointBuy/pointBuyState'

definePageMeta({
  i18n: { paths: { en: '/[system]/point-buy-calculator', es: '/[system]/calculadora-point-buy' } },
})

const route = useRoute()
const systemId = computed(() => String(route.params.system))
if (!pointBuyProfiles.some((item) => item.id === systemId.value)) {
  throw createError({ statusCode: 404, statusMessage: 'Not found', fatal: true })
}

usePageSeo({
  titleKey: 'tools.pointBuy.seo.fallbackTitle',
  descriptionKey: 'tools.pointBuy.seo.fallbackDescription',
  toolKey: 'pointBuy',
  systemId,
})
</script>

<template>
  <PointBuyCalculator :key="systemId" :system-id="systemId" />
</template>
