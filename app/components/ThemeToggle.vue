<script setup lang="ts">
const { t } = useI18n()
const colorMode = useColorMode()

const current = computed(() => colorMode.preference as ThemePreference)
const label = computed(() => t('theme.toggle', { current: t(`theme.${current.value}`) }))

// Ciclo Sistema -> Claro -> Oscuro
function cycle() {
  colorMode.preference = nextTheme(colorMode.preference)
}
</script>

<template>
  <!-- La preferencia solo se conoce en el cliente: se evita el desajuste de hidratación -->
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
      <svg v-if="current === 'system'" viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" />
      </svg>
      <svg v-else-if="current === 'light'" viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5" />
      </svg>
      <svg v-else viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />
      </svg>
    </button>
    <template #fallback>
      <span class="inline-block size-11 lg:size-9" aria-hidden="true" />
    </template>
  </ClientOnly>
</template>
