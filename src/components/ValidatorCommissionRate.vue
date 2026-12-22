<script setup lang="ts">
import { computed, type PropType } from 'vue';
import { useFormatter } from '@/stores';
import type { CommissionRate } from '@/types';
import DonutChart from '@/components/charts/DonutChart.vue';

const props = defineProps({
  commission: { type: Object as PropType<CommissionRate> },
});
const format = useFormatter();

const rate = computed(() => Number(props.commission?.commission_rates.rate || 0) * 100);
const change = computed(() => Number(props.commission?.commission_rates.max_change_rate || 0) * 100);
const max = computed(() => Number(props.commission?.commission_rates.max_rate || 1) * 100);
const short = (v: number) => Number(v.toFixed(2));

// grey = out of reach today, light = possible within a day, solid = current rate
const parts = computed(() => {
  const room = Math.max(0, max.value - rate.value);
  const down = Math.min(change.value, rate.value);
  const up = Math.min(change.value, room);
  const grey = 'color-mix(in oklab, var(--color-base-content) 15%, transparent)';
  const green = 'var(--color-success)';
  return [
    { label: '–', value: rate.value - down, color: grey },
    { label: '24h', value: down, color: green, opacity: 0.35 },
    { label: `${short(rate.value)}%`, value: Math.max(max.value * 0.08, 0.1), color: green },
    { label: '24h', value: up, color: green, opacity: 0.35 },
    { label: '–', value: room - up, color: grey },
  ];
});
</script>

<template>
  <div class="bg-base-100 rounded shadow p-4">
    <div class="text-lg text-main font-semibold mb-1">{{ $t('staking.commission') }}</div>
    <div class="text-sm text-base-content/70">
      {{ $t('staking.commission_updated') }} {{ format.toDay(commission?.update_time, 'short') }}
    </div>
    <DonutChart :parts="parts" :sweep="260" :width="7" :gap="2" class="w-52 mx-auto mt-4">
      <span class="text-4xl font-medium text-main">{{ rate.toFixed(1) }}%</span>
    </DonutChart>
    <div class="flex items-center justify-center flex-wrap gap-x-4 text-sm">
      <div class="flex items-center gap-x-2">
        <div class="bg-success w-2 h-2 rounded-full"></div>
        <span>{{ $t('staking.commission') }}: {{ short(rate) }}%</span>
      </div>
      <div class="flex items-center gap-x-2">
        <div class="bg-success w-2 h-2 rounded-full opacity-40"></div>
        <span>24h: ±{{ short(change) }}%</span>
      </div>
      <div class="flex items-center gap-x-2">
        <div class="bg-secondary w-2 h-2 rounded-full"></div>
        <span>{{ $t('staking.commission_max') }}: {{ short(max) }}%</span>
      </div>
    </div>
  </div>
</template>
