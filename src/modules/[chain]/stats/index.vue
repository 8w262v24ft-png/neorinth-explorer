<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { Icon } from '@iconify/vue';
import { useBlockchain, useStakingStore } from '@/stores';
import { get } from '@/libs/http';
import { formatValue, METRICS, TX_CAP } from '@/libs/stats';
import { useStats } from '@/libs/useStats';
import TimeChart from '@/components/charts/TimeChart.vue';
import RangePicker from '@/components/RangePicker.vue';
import Loading from '@/components/Loading.vue';

defineProps(['chain']);
const { t } = useI18n();
const store = useBlockchain();
const staking = useStakingStore();

const range = ref('1M');
const group = ref('all');
const search = ref('');
const { stats, loading, failed, token } = useStats(range);

const accounts = ref<number>();
watch(
  () => store.endpoint?.address,
  async (rest) => {
    if (!rest) return;
    const path = '/cosmos/auth/v1beta1/accounts?pagination.limit=1&pagination.count_total=true';
    const res = await get(rest.replace(/\/$/, '') + path).catch(() => null);
    const total = Number(res?.pagination?.total);
    accounts.value = total || undefined;
  },
  { immediate: true }
);

const tiles = computed(() => {
  const s = stats.value;
  if (!s) return [];
  const day = s.txs.filter((x) => x.time > Date.now() - 24 * 3600e3);
  // with more transactions a day than are read, a 24 h figure would be wrong
  const dayKnown = s.complete || day.length < s.txs.length;
  const fees = day.reduce((sum, x) => sum + x.fee, 0) / 10 ** token.value.decimals;
  const r = s.latest.result;
  const coin = (v: number, digits?: number) =>
    `${v.toLocaleString('en-US', { maximumFractionDigits: digits ?? 8 })} ${token.value.symbol}`;
  const share = (v?: number) => (v === undefined ? '' : formatValue(v * 100, 'percent', 2));
  return [
    { id: 'blockTime', value: s.blockTime ? formatValue(s.blockTime, 'seconds') : '' },
    { id: 'totalBlocks', value: s.latest.height.toLocaleString('en-US') },
    { id: 'totalTxns', value: s.totalTxs.toLocaleString('en-US') },
    { id: 'txns24', value: dayKnown ? day.length.toLocaleString('en-US') : '' },
    { id: 'fees24', value: dayKnown ? coin(fees) : '' },
    { id: 'avgFee24', value: dayKnown && day.length ? coin(fees / day.length) : '' },
    { id: 'totalAccounts', value: accounts.value?.toLocaleString('en-US') },
    { id: 'validators', value: staking.validators.length ? String(staking.validators.length) : '' },
    { id: 'supply', value: r?.supply ? coin(r.supply / 10 ** token.value.decimals, 0) : '' },
    { id: 'bonded', value: share(r?.bondedRatio) },
    { id: 'inflationNow', value: share(r?.inflation) },
    { id: 'baseFeeNow', value: r?.baseFee === undefined ? '' : `${formatValue(r.baseFee / 1e9, 'gwei')} Gwei` },
  ];
});

const groups = [...new Set(METRICS.map((m) => m.group))];
const title = (id: string) => t(`stats.metric.${id}.title`);
const text = (id: string) => t(`stats.metric.${id}.text`, { symbol: token.value.symbol });
const sections = computed(() => {
  const words = search.value.trim().toLowerCase();
  return groups
    .filter((g) => group.value === 'all' || group.value === g)
    .map((g) => ({
      id: g,
      metrics: METRICS.filter(
        (m) => m.group === g && (!words || `${title(m.id)} ${text(m.id)}`.toLowerCase().includes(words))
      ),
    }))
    .filter((s) => s.metrics.length);
});
</script>
<template>
  <div>
    <h1 class="text-2xl md:!text-[32px] leading-tight font-semibold text-main mb-5">
      {{ $t('stats.title', { name: store.current?.prettyName || chain }) }}
    </h1>
    <p v-if="failed && !stats" class="bg-base-200 rounded p-8 text-center text-secondary">{{ $t('stats.failed') }}</p>
    <Loading v-else-if="!stats" />
    <template v-else>
      <dl class="grid grid-cols-2 lg:!grid-cols-3 xl:!grid-cols-4 gap-2 mb-8">
        <div v-for="x in tiles" :key="x.id" class="bg-base-200 rounded px-3 py-3 flex items-center gap-2 min-w-0">
          <div class="min-w-0 flex-1">
            <dt class="text-xs md:!text-sm text-secondary">{{ $t(`stats.${x.id}`) }}</dt>
            <dd class="text-base md:!text-lg leading-snug font-semibold text-main break-words">{{ x.value || '–' }}</dd>
          </div>
          <span
            class="hidden md:!inline-flex tooltip tooltip-left text-secondary"
            tabindex="0"
            :data-tip="$t(`stats.${x.id}_tip`)"
            :aria-label="$t(`stats.${x.id}_tip`)"
            ><Icon icon="mdi:information-outline" class="text-lg"
          /></span>
        </div>
      </dl>

      <div class="flex flex-wrap items-center gap-x-6 gap-y-3 mb-8">
        <select v-model="group" class="field pr-8" :aria-label="$t('stats.all')">
          <option value="all">{{ $t('stats.all') }}</option>
          <option v-for="g in groups" :key="g" :value="g">{{ $t(`stats.${g}`) }}</option>
        </select>
        <RangePicker v-model="range" />
        <label class="field flex items-center gap-2 flex-1 min-w-[220px]">
          <Icon icon="mdi:magnify" class="text-lg text-secondary flex-none" />
          <input v-model="search" type="search" class="bg-transparent outline-hidden w-full" :placeholder="$t('stats.find')" />
        </label>
      </div>
      <p v-if="failed" class="text-error text-sm mb-4">{{ $t('stats.failed') }}</p>
      <p v-if="!stats.complete" class="text-sm text-secondary mb-4">{{ $t('stats.capped', { n: TX_CAP }) }}</p>
      <p v-if="!sections.length" class="py-8 text-center text-secondary">{{ $t('stats.nothing') }}</p>

      <section
        v-for="s in sections"
        :key="s.id"
        class="mb-8 transition-opacity"
        :class="{ 'opacity-50': loading }"
        :aria-busy="loading"
      >
        <h2 class="text-xl md:!text-2xl font-semibold text-main mb-4">{{ $t(`stats.${s.id}`) }}</h2>
        <div class="grid lg:!grid-cols-2 gap-4">
          <article v-for="m in s.metrics" :key="m.id" class="border border-line rounded p-4 min-w-0">
            <h3>
              <RouterLink class="text-primary font-semibold" :to="`/${chain}/stats/${m.id}?range=${range}`">{{
                title(m.id)
              }}</RouterLink>
            </h3>
            <p class="text-sm text-secondary mb-3">{{ text(m.id) }}</p>
            <TimeChart
              :buckets="stats.buckets"
              :values="stats.series[m.id]"
              :unit="m.unit"
              :zero="m.zero"
              :label="title(m.id)"
            />
          </article>
        </div>
      </section>
    </template>
  </div>
</template>
<style scoped>
@reference '../../../style.css';
.field {
  @apply h-10 px-3 rounded-sm border border-line bg-base-100 text-main text-sm font-medium;
}
</style>
<route>
    {
      meta: {
        i18n: 'stats',
        order: 10
      }
    }
  </route>
