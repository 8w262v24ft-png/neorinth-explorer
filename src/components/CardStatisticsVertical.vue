<script setup lang="ts">
import { Icon } from '@iconify/vue';

defineProps<{
  title: string;
  color?: string;
  icon: string;
  stats: string;
  change?: number;
  subtitle?: string;
}>();
</script>

<template>
  <div class="bg-base-200 rounded px-3 py-3 md:!px-4 flex items-center gap-3 min-w-0">
    <Icon v-if="icon" :icon="icon" class="text-[26px] text-primary flex-none hidden sm:!block" />
    <div class="min-w-0">
      <p class="text-sm text-secondary">{{ title }}</p>
      <p class="text-base md:!text-lg leading-snug font-semibold text-main break-words">{{ stats || '–' }}</p>
      <p v-if="subtitle" class="text-sm text-secondary truncate">{{ subtitle }}</p>
    </div>
    <span v-if="change" class="ml-auto text-sm font-semibold" :class="change > 0 ? 'text-success' : 'text-error'"
      >{{ change > 0 ? '+' : '' }}{{ change }}%</span
    >
  </div>
</template>
