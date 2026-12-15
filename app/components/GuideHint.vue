<script setup lang="ts">
const { active } = useGuide()
</script>

<template>
  <p v-if="active" class="-mt-0.5 mb-2.5 flex gap-1.5 text-[0.8125rem] leading-snug text-muted" data-testid="guide-hint">
    <AppIcon name="info" :size="14" class="mt-0.5 shrink-0 text-accent-ink" />
    <span><slot /></span>
  </p>
</template>
