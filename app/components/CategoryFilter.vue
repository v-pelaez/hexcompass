<script setup lang="ts">
import { CATEGORY_ICONS, TOOL_CATEGORIES, type CategoryFilterValue } from '~/utils/plannedTools'

// Active category; not saved: the home page always starts on "All"
const model = defineModel<CategoryFilterValue>({ required: true })

const { t } = useI18n()

const options: CategoryFilterValue[] = ['all', ...TOOL_CATEGORIES]
</script>

<template>
  <div class="flex flex-wrap gap-2" role="group" :aria-label="t('home.categoryFilter')">
    <button
      v-for="option in options"
      :key="option"
      type="button"
      class="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium"
      :class="model === option ? 'border-accent bg-accent text-on-accent' : 'border-line bg-raised'"
      :aria-pressed="model === option"
      :data-category="option"
      @click="model = option"
    >
      <AppIcon :name="option === 'all' ? 'tools' : CATEGORY_ICONS[option]" :size="16" />
      {{ option === 'all' ? t('home.filter.all') : t(`categories.${option}.name`) }}
    </button>
  </div>
</template>
