<script setup lang="ts">
import { CATEGORY_ICONS, TOOL_CATEGORIES, type CategoryFilterValue } from '~/utils/plannedTools'

// Active category; not saved: the home page always starts on "All"
const model = defineModel<CategoryFilterValue>({ required: true })

const { t } = useI18n()

const options: CategoryFilterValue[] = ['all', ...TOOL_CATEGORIES]
</script>

<template>
  <div
    class="flex gap-4 overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    role="group"
    :aria-label="t('home.categoryFilter')"
  >
    <button
      v-for="option in options"
      :key="option"
      type="button"
      class="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-0.5 text-sm transition-colors"
      :class="model === option ? 'border-accent font-semibold text-accent-ink' : 'border-transparent font-medium text-muted hover:text-fg'"
      :aria-pressed="model === option"
      :data-category="option"
      @click="model = option"
    >
      <AppIcon v-if="option !== 'all'" :name="CATEGORY_ICONS[option]" :size="15" />
      {{ option === 'all' ? t('home.allCategories') : t(`categories.${option}.name`) }}
    </button>
  </div>
</template>
