<script setup lang="ts">
const { t } = useI18n()
const colorMode = useColorMode()

const current = computed(() => colorMode.preference as ThemePreference)
const label = computed(() => t('theme.toggle', { current: t(`theme.${current.value}`) }))

// Cycle System -> Light -> Dark
function cycle() {
  colorMode.preference = nextTheme(colorMode.preference)
}
</script>

<template>
  <!-- The preference is only known on the client: this avoids a hydration mismatch -->
  <ClientOnly>
    <button
      type="button"
      data-testid="theme-toggle"
      class="flex size-11 items-center justify-center rounded-lg hover:bg-panel lg:size-9"
      :aria-label="label"
      :title="label"
      :data-theme="current"
      @click="cycle"
    >
      <AppIcon :name="current === 'system' ? 'monitor' : current === 'light' ? 'sun' : 'moon'" />
    </button>
    <template #fallback>
      <span class="inline-block size-11 lg:size-9" aria-hidden="true" />
    </template>
  </ClientOnly>
</template>
