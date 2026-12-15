<script setup lang="ts">
// The "3D dice" switch. It sits in the tray header, or in the formula row when there is no tray
defineProps<{ checked: boolean }>()
defineEmits<{ toggle: [] }>()

const { t } = useI18n()
const hintId = useId()
const button = useTemplateRef('button')

defineExpose({ focus: () => button.value?.focus() })
</script>

<template>
  <button
    ref="button"
    type="button"
    role="switch"
    :aria-checked="checked"
    :aria-describedby="hintId"
    :title="t(checked ? 'dice.threeD.onHint' : 'dice.threeD.offHint')"
    class="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 px-1 text-sm font-semibold"
    data-testid="switch-3d"
    @click="$emit('toggle')"
  >
    <AppIcon name="box" :size="18" class="shrink-0 text-accent-ink" />{{ t('dice.threeD.toggle') }}
    <span class="relative h-[26px] w-[46px] rounded-full border" :class="checked ? 'border-accent bg-accent' : 'border-line bg-panel'" aria-hidden="true">
      <span class="absolute left-0.5 top-0.5 size-5 rounded-full transition-transform motion-reduce:transition-none" :class="checked ? 'translate-x-5 bg-on-accent' : 'bg-muted'" />
    </span>
  </button>
  <span :id="hintId" class="sr-only">{{ t(checked ? 'dice.threeD.onHint' : 'dice.threeD.offHint') }}</span>
</template>
