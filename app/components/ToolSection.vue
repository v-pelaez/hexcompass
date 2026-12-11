<script setup lang="ts">
import type { IconName } from '~/utils/icons'

defineProps<{
  title: string
  subtitle?: string
  // Position in a guided flow; takes precedence over the icon
  step?: number
  icon?: IconName
}>()

const headingId = useId()
</script>

<template>
  <section :aria-labelledby="headingId" class="tool-section rounded-xl border border-line bg-bg p-4 [.tool-section+&]:mt-4">
    <div class="mb-3 border-b border-line pb-2">
      <div class="flex flex-wrap items-center gap-2">
        <span v-if="step !== undefined" class="flex size-6 shrink-0 items-center justify-center rounded-full bg-soft text-xs font-bold text-accent-ink" data-testid="step">{{ step }}</span>
        <AppIcon v-else-if="icon" :name="icon" :size="18" class="shrink-0 text-accent-ink" />
        <h2 :id="headingId" class="text-base font-semibold">{{ title }}</h2>
        <slot name="help" />
      </div>
      <p v-if="subtitle" class="mt-1 text-sm text-muted">{{ subtitle }}</p>
    </div>
    <slot />
  </section>
</template>
