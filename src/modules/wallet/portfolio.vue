<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { CosmosRestClient } from '@/libs/client';
import { useBlockchain, useFormatter, useStorageStore } from '@/stores';
import type { Coin } from '@/types';
import ShareChart from '@/components/charts/ShareChart.vue';
import type { AccountEntry } from './utils';

interface Row {
  account: AccountEntry;
  denom: string;
  available: bigint;
  staked: bigint;
}

const { t } = useI18n();
const format = useFormatter();
const chainStore = useBlockchain();
const storage = useStorageStore();

function saved(): AccountEntry[] {
  try {
    const raw = storage.currentStorage.getItem('imported-addresses') || localStorage.getItem('imported-addresses') || '{}';
    return (Object.values(JSON.parse(raw)) as AccountEntry[][]).flat().filter((x) => x?.address && x.endpoint);
  } catch {
    return [];
  }
}

const rows = ref<Row[]>([]);
const failed = ref(false);
const accounts = saved();
const loading = ref(accounts.length > 0);

async function load(account: AccountEntry) {
  const endpoint = chainStore.randomEndpoint(account.chainName);
  const client = CosmosRestClient.newDefault(endpoint?.address || account.endpoint!);
  const [bank, staking] = await Promise.all([
    client.getBankBalances(account.address),
    client.getStakingDelegations(account.address),
  ]);
  const byDenom: Record<string, Row> = {};
  const row = (denom: string) => (byDenom[denom] ??= { account, denom, available: 0n, staked: 0n });
  bank.balances?.forEach((c) => (row(c.denom).available += BigInt(c.amount)));
  staking.delegation_responses?.forEach((d) => (row(d.balance.denom).staked += BigInt(d.balance.amount)));
  rows.value.push(...Object.values(byDenom));
}
Promise.allSettled(accounts.map(load)).then((done) => {
  failed.value = done.some((x) => x.status === 'rejected');
  loading.value = false;
});

const coin = (denom: string, amount: bigint): Coin => ({ denom, amount: String(amount) });
const show = (denom: string, amount: bigint) => format.formatToken(coin(denom, amount), true, '0,0.[0000]');

const totals = computed(() => {
  const out: Record<string, { denom: string; available: bigint; staked: bigint }> = {};
  rows.value.forEach((r) => {
    const x = (out[r.denom] ??= { denom: r.denom, available: 0n, staked: 0n });
    x.available += r.available;
    x.staked += r.staked;
  });
  return Object.values(out);
});
const parts = (x: { denom: string; available: bigint; staked: bigint }) => [
  { label: t('portfolio.available'), value: format.tokenAmountNumber(coin(x.denom, x.available)), color: 'var(--color-info)' },
  { label: t('portfolio.staked'), value: format.tokenAmountNumber(coin(x.denom, x.staked)), color: 'var(--color-warning)' },
];
</script>
<template>
  <div class="bg-base-100 rounded-md p-5">
    <h2 class="text-2xl font-bold">{{ $t('portfolio.title') }}</h2>
    <div v-if="loading" class="py-10 text-center"><span class="loading loading-spinner"></span></div>
    <p v-else-if="failed" class="alert alert-error my-4" role="alert">{{ $t('portfolio.failed') }}</p>
    <p v-else-if="!rows.length" class="py-10 text-center text-secondary">{{ $t('portfolio.empty') }}</p>
    <div v-for="x in totals" :key="x.denom" class="grid md:!grid-cols-2 items-center gap-4 my-6">
      <ShareChart :parts="parts(x)" />
      <dl class="text-center">
        <dt class="text-secondary">{{ $t('portfolio.total') }}</dt>
        <dd class="text-2xl font-bold text-main">{{ show(x.denom, x.available + x.staked) }}</dd>
      </dl>
    </div>
    <div v-if="rows.length" class="overflow-x-auto">
      <table class="table w-full">
        <thead class="bg-base-200">
          <tr>
            <th>{{ $t('portfolio.address') }}</th>
            <th class="text-right">{{ $t('portfolio.available') }}</th>
            <th class="text-right">{{ $t('portfolio.staked') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.account.address + r.denom">
            <td>
              <RouterLink class="text-primary" :to="`/${r.account.chainName}/account/${r.account.address}`">
                {{ r.account.address.slice(0, 14) }}…{{ r.account.address.slice(-6) }}
              </RouterLink>
            </td>
            <td class="text-right">{{ show(r.denom, r.available) }}</td>
            <td class="text-right">{{ show(r.denom, r.staked) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="text-center mt-5">
      <RouterLink to="./accounts" class="btn btn-link">{{ $t('portfolio.add') }}</RouterLink>
    </div>
  </div>
</template>
