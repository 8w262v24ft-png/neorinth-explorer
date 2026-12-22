<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { Icon } from '@iconify/vue';
import dayjs from 'dayjs';
import { formatValue, METRICS, RANGES, TX_CAP } from '@/libs/stats';
import { useStats } from '@/libs/useStats';
import TimeChart from '@/components/charts/TimeChart.vue';
import RangePicker from '@/components/RangePicker.vue';
import Loading from '@/components/Loading.vue';

const props = defineProps(['chain', 'metric']);
const query = String(useRoute().query.range || '');
const range = ref(RANGES.some((r) => r.id === query) ? query : '1M');
const { stats, loading, failed, token } = useStats(range);
const metric = computed(() => METRICS.find((m) => m.id === props.metric));

// newest first, like every other list
const rows = computed(() => {
  const s = stats.value;
  if (!s || !metric.value) return [];
  return s.buckets.map((b, i) => ({ ...b, value: s.series[metric.value!.id][i] })).reverse();
});
const stamp = (t: number) => dayjs(t).format('YYYY-MM-DD HH:mm');
function download() {
  const lines = [...rows.value].reverse().map((r) => `${stamp(r.start)},${stamp(r.end)},${r.value ?? ''}`);
  const url = URL.createObjectURL(new Blob([['from,to,value', ...lines].join('\n')], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${props.chain}-${props.metric}-${range.value}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
</script>
<template>
  <div>
    <RouterLink class="inline-flex items-center gap-1 text-sm text-primary font-medium mb-3" :to="`/${chain}/stats`"
      ><Icon icon="mdi:chevron-left" class="text-lg" />{{ $t('stats.back') }}</RouterLink
    >
    <p v-if="!metric" class="py-8 text-center text-secondary">{{ $t('stats.nothing') }}</p>
    <template v-else>
      <h1 class="text-2xl md:!text-[32px] leading-tight font-semibold text-main mb-2">
        {{ $t(`stats.metric.${metric.id}.title`) }}
      </h1>
      <p class="text-main mb-5">{{ $t(`stats.metric.${metric.id}.text`, { symbol: token.symbol }) }}</p>
      <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
        <RangePicker v-model="range" />
        <button
          type="button"
          class="h-10 px-3 inline-flex items-center gap-2 rounded-sm border border-line text-sm font-medium text-main"
          :disabled="!rows.length"
          @click="download"
        >
          <Icon icon="mdi:download" class="text-lg" />{{ $t('stats.csv') }}
        </button>
      </div>
      <p v-if="failed" class="text-error text-sm mb-4">{{ $t('stats.failed') }}</p>
      <Loading v-if="!stats && !failed" />
      <div v-if="stats" class="transition-opacity" :class="{ 'opacity-50': loading }" :aria-busy="loading">
        <p v-if="!stats.complete" class="text-sm text-secondary mb-4">{{ $t('stats.capped', { n: TX_CAP }) }}</p>
        <TimeChart
          :buckets="stats.buckets"
          :values="stats.series[metric.id]"
          :unit="metric.unit"
          :zero="metric.zero"
          :label="$t(`stats.metric.${metric.id}.title`)"
          :height="400"
        />
        <table class="w-full text-sm mt-8">
          <thead>
            <tr class="text-left text-secondary bg-base-200">
              <th class="font-medium px-3 py-3 rounded-l-md">{{ $t('stats.period') }}</th>
              <th class="font-medium px-3 py-3 text-right rounded-r-md">{{ $t('stats.value') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in rows" :key="r.start" class="border-b border-line text-main">
              <td class="px-3 py-3">
                {{ stamp(r.start) }} <span v-if="i === 0" class="text-secondary">({{ $t('stats.incomplete') }})</span>
              </td>
              <td class="px-3 py-3 text-right tabular-nums">
                {{ r.value === null ? '–' : formatValue(r.value, metric.unit) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
