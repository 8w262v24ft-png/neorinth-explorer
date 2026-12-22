<script lang="ts" setup>
import { RANGES } from '@/libs/stats';
defineProps<{ modelValue: string }>();
defineEmits<{ (e: 'update:modelValue', v: string): void }>();
</script>
<template>
  <div class="flex flex-wrap gap-2 text-sm font-medium">
    <button
      v-for="r in RANGES"
      :key="r.id"
      type="button"
      class="h-10 px-3 rounded-sm border"
      :class="modelValue === r.id ? 'range-active' : 'border-line text-main'"
      :aria-pressed="modelValue === r.id"
      @click="$emit('update:modelValue', r.id)"
    >
      {{ r.id === 'all' ? $t('stats.all_time') : r.id }}
    </button>
  </div>
</template>
<style scoped>
@reference '../style.css';
.range-active {
  @apply bg-primary/10 border-primary text-primary;
}
</style>
