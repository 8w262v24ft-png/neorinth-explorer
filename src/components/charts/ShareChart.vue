<script lang="ts" setup>
import { computed } from 'vue';
import DonutChart from './DonutChart.vue';

const props = defineProps<{ parts: { value: number; label: string; color: string }[] }>();
const total = computed(() => props.parts.reduce((s, p) => s + p.value, 0));
const percent = (v: number) => {
  const p = total.value > 0 ? (v / total.value) * 100 : 0;
  return p > 0 && p < 0.1 ? '< 0.1%' : `${p.toFixed(1)}%`;
};
</script>
<template>
  <div class="px-4 py-2">
    <DonutChart :parts="parts" class="w-56 mx-auto" />
    <ul class="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
      <li v-for="p in parts" :key="p.label" class="flex items-center gap-x-2">
        <span class="w-2.5 h-2.5 rounded-full" :style="{ background: p.color }"></span>
        <span class="text-secondary">{{ p.label }}</span>
        <b class="font-semibold text-main">{{ percent(p.value) }}</b>
      </li>
    </ul>
  </div>
</template>
