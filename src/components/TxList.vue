<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useBaseStore, useBlockchain, useFormatter } from '@/stores';
import { PageRequest, type TxResponse } from '@/types';
import PaginationBar from '@/components/PaginationBar.vue';
import Loading from '@/components/Loading.vue';
import { txError } from '@/libs/utils';
import AddressTag from '@/components/AddressTag.vue';

const props = defineProps({
  chain: { type: String, required: true },
  limit: { type: Number, default: 6 },
  paginate: { type: Boolean, default: false },
});
const emit = defineEmits<{ (e: 'total', total: number): void }>();

const base = useBaseStore();
const chainStore = useBlockchain();
const format = useFormatter();
const txs = ref([] as TxResponse[]);
const total = ref(0);
const page = ref(1);
const state = ref<'loading' | 'ready' | 'failed'>('loading');
let request = 0;

async function load(p = page.value) {
  if (!chainStore.rpc) return;
  page.value = p;
  const id = ++request;
  const pageRequest = new PageRequest();
  pageRequest.setPageSize(props.limit);
  // SDK >= 0.50 ignores pagination.offset here and reads page / limit instead
  const query = `?events=${encodeURIComponent('tx.height>0')}&page=${p}&limit=${props.limit}`;
  try {
    const res: any = await chainStore.rpc.getTxs(query, {}, pageRequest);
    if (id !== request) return;
    // errors come back as a JSON body without tx_responses
    if (!Array.isArray(res?.tx_responses)) throw new Error(res?.message || 'unexpected response');
    txs.value = res.tx_responses;
    total.value = Number(res.total || res.pagination?.total || 0);
    state.value = 'ready';
    emit('total', total.value);
  } catch (e) {
    console.error(e);
    if (id === request && !txs.value.length) state.value = 'failed';
  }
}
onMounted(() => load());
watch(
  () => chainStore.endpoint.address,
  () => load(1)
);
// Reload once a new block actually contains transactions.
watch(
  () => base.latest?.block?.header?.height,
  () => {
    if (page.value !== 1) return;
    if (state.value !== 'ready' || base.latest?.block?.data?.txs?.length) setTimeout(() => load(1), 800);
  }
);

const rows = computed(() =>
  txs.value.map((x) => {
    const messages: any[] = (x.tx as any)?.body?.messages || [];
    const m = messages[0] || {};
    const events: any[] = (x as any).events || [];
    const attr = (type: string, key: string) =>
      events
        .filter((e) => e.type === type)
        .flatMap((e) => e.attributes)
        .find((a) => a.key === key)?.value;
    const feeCoins = (x.tx as any)?.auth_info?.fee?.amount;
    const evmAmount = attr('ethereum_tx', 'amount');
    let amount = Array.isArray(m.amount) ? m.amount : m.amount?.denom ? [m.amount] : [];
    if (evmAmount && feeCoins?.[0]) amount = [{ amount: evmAmount, denom: feeCoins[0].denom }];
    return {
      hash: x.txhash,
      height: x.height,
      time: x.timestamp,
      ok: !txError(x),
      type: format.messages(messages),
      from: m.from_address || m.delegator_address || m.sender || m.voter || m.proposer || attr('message', 'sender') || '',
      to: m.to_address || m.validator_address || m.receiver || attr('ethereum_tx', 'recipient') || '',
      amount: amount.length ? format.formatTokens(amount) : '',
      fee: format.formatTokens(feeCoins),
    };
  })
);
</script>
<template>
  <Loading v-if="state === 'loading'" :bordered="false" />
  <p v-else-if="!rows.length" class="py-8 text-center text-secondary">
    {{ state === 'failed' ? $t('home.load_failed') : $t('home.no_txs') }}
  </p>
  <ul v-else class="divide-y divide-line">
    <li v-for="t in rows" :key="t.hash" class="grid gap-x-6 gap-y-2 py-3 md:!grid-cols-[1.3fr_1.2fr_1fr] items-center">
      <div class="min-w-0">
        <div class="flex flex-wrap gap-1.5 mb-1">
          <span class="px-2 py-0.5 rounded-sm text-sm font-medium bg-primary/10 text-primary">{{ t.type }}</span>
          <span
            class="px-2 py-0.5 rounded-sm text-sm font-medium"
            :class="t.ok ? 'bg-base-200 text-secondary' : 'bg-error/10 text-error'"
            >{{ t.ok ? $t('home.success') : $t('home.failed') }}</span
          >
        </div>
        <div class="flex items-baseline gap-3">
          <RouterLink class="text-primary font-medium truncate" :to="`/${chain}/tx/${t.hash}`"
            >{{ t.hash.slice(0, 10) }}…{{ t.hash.slice(-6) }}</RouterLink
          >
          <span class="text-sm text-secondary whitespace-nowrap">{{ format.toDay(t.time, 'from') }}</span>
        </div>
      </div>
      <div class="min-w-0 text-sm grid gap-1">
        <div v-if="t.from" class="flex items-center gap-2">
          <span class="text-secondary w-9">{{ $t('home.from') }}</span><AddressTag :chain="chain" :address="t.from" />
        </div>
        <div v-if="t.to" class="flex items-center gap-2">
          <span class="text-secondary w-9">{{ $t('home.to') }}</span><AddressTag :chain="chain" :address="t.to" />
        </div>
      </div>
      <div class="min-w-0 text-sm md:!text-right">
        <div v-if="t.amount" class="text-main font-medium">{{ t.amount }}</div>
        <div class="text-secondary">{{ $t('home.fee') }} {{ t.fee || '–' }}</div>
        <div class="text-secondary">
          {{ $t('home.block') }}
          <RouterLink class="text-primary" :to="`/${chain}/block/${t.height}`">{{ t.height }}</RouterLink>
        </div>
      </div>
    </li>
  </ul>
  <PaginationBar v-if="paginate && total > limit" :limit="limit" :total="String(total)" :callback="load" />
</template>
