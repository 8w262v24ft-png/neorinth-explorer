<script lang="ts" setup>
import { computed, onUnmounted, ref, watch } from 'vue';
import { Icon } from '@iconify/vue';
import { useBaseStore, useBlockchain, useFormatter, useStakingStore } from '@/stores';
import { consensusPubkeyToHexAddress } from '@/libs';
import { fetchMaxGas, fetchRows, fillResults, type BlockRow } from '@/libs/blockRows';
import AddressTag from '@/components/AddressTag.vue';
import Loading from '@/components/Loading.vue';

const props = defineProps(['chain']);
const PER_PAGE = 25;

const base = useBaseStore();
const chainStore = useBlockchain();
const staking = useStakingStore();
const format = useFormatter();

const rows = ref<BlockRow[]>([]);
const page = ref(1);
const head = ref(0); // newest block of page 1; stands still while older pages are read
const maxGas = ref(0);
const loading = ref(true);
const failed = ref(false);

const rpcUrl = computed(() => chainStore.current?.endpoints?.rpc?.[0]?.address || '');
const asset = computed(() => chainStore.current?.assets?.[0]);
const latest = computed(() => Number(base.latest?.block?.header?.height || 0));
const pages = computed(() => Math.max(1, Math.ceil(head.value / PER_PAGE)));

let request = 0;
async function load(target: number, top: number) {
  if (!rpcUrl.value || !top) return;
  const id = ++request;
  const active = () => id === request;
  const high = top - (target - 1) * PER_PAGE;
  try {
    const next = await fetchRows(rpcUrl.value, Math.max(1, high - PER_PAGE + 1), high);
    if (!active()) return;
    // keep figures that are already known, so that rows do not flicker on refresh
    const known = new Map(rows.value.map((r) => [r.height, r.result]));
    rows.value = next.map((r) => ({ ...r, result: known.get(r.height) }));
    page.value = target;
    head.value = top;
    failed.value = false;
    loading.value = false;
    if (!maxGas.value) fetchMaxGas(rpcUrl.value).then((x) => (maxGas.value = x), console.error);
    await fillResults(rpcUrl.value, rows.value, asset.value?.base || '', active);
  } catch (e) {
    console.error(e);
    if (!active()) return;
    failed.value = !rows.value.length;
    loading.value = false;
  }
}
function go(target: number) {
  if (target < 1 || target > pages.value) return;
  load(target, target === 1 ? latest.value : head.value);
}
watch(
  [latest, rpcUrl],
  () => {
    if (page.value === 1) load(1, latest.value);
  },
  { immediate: true }
);
onUnmounted(() => (request += 1));

const operators = computed(
  () => new Map(staking.validators.map((v) => [consensusPubkeyToHexAddress(v.consensus_pubkey), v.operator_address]))
);
const share = (gas: number) => (maxGas.value > 0 ? (gas / maxGas.value) * 100 : 0);
const percent = (v: number) => (v > 0 && v < 0.01 ? '<0.01%' : `${v.toFixed(2)}%`);
const utilization = computed(() => {
  const done = rows.value.filter((r) => r.result);
  if (page.value !== 1 || !done.length || maxGas.value <= 0) return '';
  return percent(done.reduce((sum, r) => sum + share(r.result!.gasUsed), 0) / done.length);
});
function tokens(v: bigint) {
  return (Number(v) / 10 ** decimals.value).toLocaleString('en-US', {
    maximumFractionDigits: 8,
  });
}
const decimals = computed(() => Math.max(0, ...(asset.value?.denom_units || []).map((u) => Number(u.exponent))));
const gwei = (v: number) => `${(v / 1e9).toLocaleString('en-US', { maximumFractionDigits: 4 })} Gwei`;
</script>
<template>
  <div>
    <h1 class="text-2xl md:!text-[32px] leading-tight font-semibold text-main mb-5">{{ $t('module.blocks') }}</h1>

    <div class="flex flex-wrap items-center justify-end gap-x-8 gap-y-3 mb-4 text-sm">
      <span v-if="utilization" class="text-main mr-auto md:!mr-0"
        >{{ $t('home.utilization', { n: rows.length }) }}: <b class="text-primary">{{ utilization }}</b></span
      >
      <RouterLink
        class="inline-flex items-center gap-2 text-primary font-medium"
        :to="`/${chain}/block/${latest + 10000}`"
        ><Icon icon="mdi:timer-sand" class="text-lg" />{{ $t('home.countdown') }}</RouterLink
      >
      <nav class="flex items-center gap-2" :aria-label="$t('module.blocks')">
        <button type="button" class="page-btn px-3" :disabled="page === 1" @click="go(1)">{{ $t('home.first') }}</button>
        <button type="button" class="page-btn" :disabled="page === 1" :aria-label="$t('home.newer')" @click="go(page - 1)">
          <Icon icon="mdi:chevron-left" class="text-xl" />
        </button>
        <span class="page-btn px-3 !border-transparent bg-base-200 font-semibold">{{ page }}</span>
        <button type="button" class="page-btn" :disabled="page >= pages" :aria-label="$t('home.older')" @click="go(page + 1)">
          <Icon icon="mdi:chevron-right" class="text-xl" />
        </button>
      </nav>
    </div>

    <Loading v-if="loading" />
    <p v-else-if="failed" class="bg-base-100 rounded p-8 text-center text-secondary">{{ $t('home.blocks_failed') }}</p>
    <div v-else class="overflow-x-auto">
      <table class="blocks w-full min-w-[980px] text-sm">
        <thead>
          <tr>
            <th>{{ $t('home.block') }}</th>
            <th>{{ $t('home.size') }}</th>
            <th>{{ $t('account.validator') }}</th>
            <th class="num">Txn</th>
            <th>{{ $t('home.gas_used') }}</th>
            <th>{{ $t('home.reward') }} {{ asset?.symbol }}</th>
            <th>{{ $t('home.fees') }} {{ asset?.symbol }}</th>
            <th class="num">Base fee</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="page === 1" class="scan">
            <td colspan="8">{{ $t('home.scanning') }}</td>
          </tr>
          <tr v-for="r in rows" :key="r.height">
            <td>
              <RouterLink class="text-primary font-semibold" :to="`/${chain}/block/${r.height}`">{{ r.height }}</RouterLink>
              <div class="text-secondary mt-1" :title="format.toLocaleDate(r.time)">{{ format.toDay(r.time, 'from') }}</div>
            </td>
            <td>{{ r.size.toLocaleString('en-US') }}</td>
            <td>
              <AddressTag v-if="operators.get(r.proposer)" :chain="chain" :address="operators.get(r.proposer)!" />
              <span v-else class="text-secondary" :title="r.proposer">{{ r.proposer.slice(0, 10) }}…</span>
            </td>
            <td class="num">
              <RouterLink v-if="r.txs" class="text-primary font-medium" :to="`/${chain}/block/${r.height}`">{{
                r.txs
              }}</RouterLink>
              <template v-else>0</template>
            </td>
            <template v-if="r.result">
              <td>
                {{ r.result.gasUsed.toLocaleString('en-US') }}
                <div v-if="maxGas > 0" class="flex items-center gap-2 mt-1 text-secondary font-medium">
                  <span class="w-12 h-1 rounded-full bg-base-300 overflow-hidden"
                    ><i class="block h-full bg-primary" :style="{ width: `${Math.min(100, share(r.result.gasUsed))}%` }"></i
                  ></span>
                  {{ percent(share(r.result.gasUsed)) }}
                </div>
              </td>
              <td>{{ tokens(r.result.minted + r.result.fees) }}</td>
              <td>{{ tokens(r.result.fees) }}</td>
              <td class="num whitespace-nowrap">{{ r.result.baseFee === undefined ? '–' : gwei(r.result.baseFee) }}</td>
            </template>
            <template v-else>
              <td v-for="i in 4" :key="i" class="text-secondary" :class="{ num: i === 4 }">
                {{ r.result === null ? '–' : '…' }}
              </td>
            </template>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
@reference '../../../style.css';
.blocks th {
  @apply bg-base-200 text-secondary font-medium text-left whitespace-nowrap px-3 py-3;
}
.blocks th:first-child {
  border-radius: 0.625rem 0 0 0;
}
.blocks th:last-child {
  border-radius: 0 0.625rem 0 0;
}
.blocks td {
  @apply px-3 py-3 align-top text-main border-b border-line;
}
.blocks .num {
  text-align: right;
}
.blocks .scan td {
  @apply py-2 bg-primary/10;
}
.page-btn {
  @apply inline-flex items-center justify-center h-9 min-w-[36px] rounded-sm border border-line text-main;
}
.page-btn:disabled {
  opacity: 0.4;
}
</style>

<route>
    {
      meta: {
        i18n: 'blocks',
        order: 5
      }
    }
  </route>
