<script lang="ts" setup>
import { computed, onUnmounted, ref, watch } from 'vue';
import { Icon } from '@iconify/vue';
import dayjs from 'dayjs';
import { useBaseStore, useBlockchain } from '@/stores';
import { fetchMaxGas, fetchRows, fillResults, type BlockRow } from '@/libs/blockRows';
import { formatValue } from '@/libs/stats';
import { useStats } from '@/libs/useStats';
import TimeChart from '@/components/charts/TimeChart.vue';
import RangePicker from '@/components/RangePicker.vue';
import Loading from '@/components/Loading.vue';

defineProps(['chain']);
const BLOCKS = 25;
// gas of common actions; Cosmos transactions pay for the gas they reserve
const ACTIONS = [
  { id: 'evm', gas: 21000 },
  { id: 'erc20', gas: 65000 },
  { id: 'cosmos', gas: 137000 },
];

const base = useBaseStore();
const store = useBlockchain();
const range = ref('1M');
const { stats, loading, token } = useStats(range);

const rows = ref<BlockRow[]>([]);
const maxGas = ref(0);
const updated = ref<Date>();
const failed = ref(false);
const rpcUrl = computed(() => store.current?.endpoints?.rpc?.[0]?.address || '');
const latest = computed(() => Number(base.latest?.block?.header?.height || 0));
let request = 0;
watch(
  [rpcUrl, latest],
  async () => {
    if (!rpcUrl.value || !latest.value) return;
    const id = ++request;
    const active = () => id === request;
    try {
      const next = await fetchRows(rpcUrl.value, Math.max(1, latest.value - BLOCKS + 1), latest.value);
      if (!maxGas.value) maxGas.value = await fetchMaxGas(rpcUrl.value);
      await fillResults(rpcUrl.value, next, token.value.denom, active);
      if (!active()) return;
      rows.value = next.filter((r) => r.result);
      updated.value = new Date();
      failed.value = !rows.value.length;
    } catch (e) {
      console.error(e);
      if (active()) failed.value = !rows.value.length;
    }
  },
  { immediate: true }
);
onUnmounted(() => (request += 1));

const load = computed(() => {
  if (!rows.value.length || maxGas.value <= 0) return undefined;
  return (rows.value.reduce((sum, r) => sum + r.result!.gasUsed, 0) / rows.value.length / maxGas.value) * 100;
});
const level = computed(() => ((load.value ?? 0) < 50 ? 'low' : (load.value ?? 0) < 80 ? 'medium' : 'high'));
const loadColor = computed(() => ({ low: 'text-success', medium: 'text-warning', high: 'text-error' }[level.value]));
const baseFee = computed(() => rows.value[0]?.result?.baseFee);

// price levels that wallets offer for this chain, never below the current base fee
const levels = computed(() => {
  if (baseFee.value === undefined) return [];
  const now = baseFee.value;
  const steps: any = store.current?.keplrPriceStep || {};
  const price = (v: unknown, factor: number) => Math.max(now, Number(v) || now * factor);
  return [
    { id: 'fast', icon: 'mdi:rocket-launch-outline', price: price(steps.high, 2) },
    { id: 'normal', icon: 'mdi:gas-station-outline', price: price(steps.average, 1.5) },
    { id: 'slow', icon: 'mdi:gas-station-outline', price: price(steps.low, 1) },
  ];
});
const cost = (gas: number, price: number) => formatValue((gas * price) / 10 ** token.value.decimals, 'token');
const gwei = (v: number) => formatValue(v / 1e9, 'gwei');
</script>
<template>
  <div>
    <h1 class="text-2xl md:!text-[32px] leading-tight font-semibold text-main mb-4">{{ $t('gas.title') }}</h1>
    <p v-if="failed" class="bg-base-200 rounded p-8 text-center text-secondary">{{ $t('home.blocks_failed') }}</p>
    <Loading v-else-if="!rows.length" />
    <template v-else>
      <p class="flex flex-wrap gap-x-4 gap-y-1 text-main font-medium mb-8">
        <span v-if="load !== undefined"
          >{{ $t('gas.utilization') }}
          <b class="font-semibold" :class="loadColor"
            >{{ load > 0 && load < 0.01 ? '<0.01%' : `${load.toFixed(2)}%` }} — {{ $t(`gas.${level}`) }}</b
          ></span
        >
        <span
          >{{ $t('gas.updated') }} <span class="text-secondary">{{ dayjs(updated).format('DD MMM, HH:mm:ss') }}</span></span
        >
      </p>

      <h2 class="text-xl md:!text-2xl font-semibold text-main mb-4">
        {{ $t('gas.track', { name: store.current?.prettyName || chain }) }}
      </h2>
      <div class="grid md:!grid-cols-3 border border-line rounded overflow-hidden divide-y md:!divide-y-0 md:!divide-x divide-line">
        <div v-for="(l, i) in levels" :key="l.id" class="p-6" :class="{ 'bg-base-200': i > 0 }">
          <h3 class="text-lg font-semibold text-main mb-2">{{ $t(`gas.${l.id}`) }}</h3>
          <p class="flex items-center gap-2 text-3xl font-semibold text-main mb-3">
            <Icon :icon="l.icon" class="flex-none" />{{ gwei(l.price) }} Gwei
          </p>
          <p class="text-sm text-secondary mb-1">
            ≈ {{ cost(21000, l.price) }} {{ $t('gas.per_transfer', { symbol: token.symbol }) }}
          </p>
          <p class="text-sm text-secondary">
            {{ $t('gas.split', { base: gwei(baseFee!), tip: gwei(l.price - baseFee!) }) }}
          </p>
        </div>
      </div>
      <p v-if="level === 'low' && stats" class="text-sm text-secondary mt-3">
        {{ $t('gas.note', { s: Math.round(stats.blockTime) }) }}
      </p>

      <h2 class="text-xl md:!text-2xl font-semibold text-main mt-10 mb-4">{{ $t('gas.costs') }}</h2>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[620px] text-sm text-main">
          <thead>
            <tr class="text-left text-secondary bg-base-200">
              <th class="cell rounded-l-md">{{ $t('gas.action') }}</th>
              <th class="cell text-right">{{ $t('gas.gas') }}</th>
              <th v-for="(l, i) in levels" :key="l.id" class="cell text-right" :class="{ 'rounded-r-md': i === 2 }">
                {{ $t(`gas.${l.id}`) }}, {{ token.symbol }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in ACTIONS" :key="a.id" class="border-b border-line">
              <td class="cell">{{ $t(`gas.${a.id}`) }}</td>
              <td class="cell text-right tabular-nums">{{ a.gas.toLocaleString('en-US') }}</td>
              <td v-for="l in levels" :key="l.id" class="cell text-right tabular-nums">{{ cost(a.gas, l.price) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <section v-if="stats" class="mt-10" :aria-busy="loading">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 class="text-xl md:!text-2xl font-semibold text-main">{{ $t('gas.history') }}</h2>
        <RouterLink class="text-primary font-medium" :to="`/${chain}/stats`">{{ $t('home.charts') }}</RouterLink>
      </div>
      <RangePicker v-model="range" class="mb-4" />
      <article class="border border-line rounded p-4 transition-opacity" :class="{ 'opacity-50': loading }">
        <h3 class="font-semibold text-main">{{ $t('stats.metric.baseFee.title') }}</h3>
        <p class="text-sm text-secondary mb-3">{{ $t('stats.metric.baseFee.text') }}</p>
        <TimeChart
          :buckets="stats.buckets"
          :values="stats.series.baseFee"
          unit="gwei"
          zero
          :label="$t('stats.metric.baseFee.title')"
          :height="260"
        />
      </article>
    </section>

    <h2 class="text-xl md:!text-2xl font-semibold text-main mt-10 mb-2">{{ $t('gas.questions') }}</h2>
    <details v-for="i in 3" :key="i" class="border-b border-line py-3">
      <summary class="cursor-pointer font-medium text-main">{{ $t(`gas.q${i}`) }}</summary>
      <p class="pt-2 text-base-content max-w-[70ch]">{{ $t(`gas.a${i}`, { symbol: token.symbol }) }}</p>
    </details>
  </div>
</template>
<style scoped>
@reference '../../../style.css';
.cell {
  @apply font-medium px-3 py-3;
}
</style>
<route>
    {
      meta: {
        i18n: 'gas',
        order: 11
      }
    }
  </route>
