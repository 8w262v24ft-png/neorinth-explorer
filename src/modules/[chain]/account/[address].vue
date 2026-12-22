<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { useBlockchain, useFormatter, useStakingStore, useTxDialog } from '@/stores';
import DynamicComponent from '@/components/dynamic/DynamicComponent.vue';
import ShareChart from '@/components/charts/ShareChart.vue';
import { computed, ref } from '@vue/reactivity';
import { onMounted } from 'vue';
import { Icon } from '@iconify/vue';

import { PageRequest } from '@/types';
import type { AuthAccount, Delegation, TxResponse, DelegatorRewards, UnbondingResponses } from '@/types';
import type { Coin } from '@cosmjs/amino';
import Countdown from '@/components/Countdown.vue';
import { useQRCode } from '@vueuse/integrations/useQRCode';
import { isOfacSanctionedEvm } from '@/libs/ofac';
import { txError } from '@/libs/utils';
import { toEth } from '@/wallet/tx';
import PaginationBar from '@/components/PaginationBar.vue';

const props = defineProps(['address', 'chain']);
const addressQrCode = useQRCode(computed(() => String(props.address || '')));

const blockchain = useBlockchain();
const stakingStore = useStakingStore();
const dialog = useTxDialog();
const format = useFormatter();
const account = ref({} as AuthAccount);
const txs = ref({} as TxResponse[]);
const delegations = ref([] as Delegation[]);
const rewards = ref({} as DelegatorRewards);
const balances = ref([] as Coin[]);
const recentReceived = ref([] as TxResponse[]);
const unbonding = ref([] as UnbondingResponses[]);
const unbondingTotal = ref(0);
const failed = ref(false);
const PAGE = 20;
const sentTotal = ref('');
const receivedTotal = ref('');
const addressQrModal = ref(false);
const addressCopied = ref(false);
const publicKeyCopied = ref(false);
const copiedTxHash = ref('');
const EVM_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const ofacSanctioned = ref(false);
const { t } = useI18n();
onMounted(() => {
  loadAccount(props.address);
});
// Only the own token counts for the chart: amounts of different tokens cannot be added up
const nativeAmount = (coin?: Coin) =>
  coin?.denom === blockchain.current?.assets?.[0]?.base ? format.tokenAmountNumber(coin) : 0;
const totalAmountByCategory = computed(() => {
  let sumDel = 0;
  delegations.value?.forEach((x) => {
    sumDel += nativeAmount(x.balance);
  });
  let sumRew = 0;
  rewards.value?.total?.forEach((x) => {
    sumRew += nativeAmount(x);
  });
  let sumBal = 0;
  balances.value?.forEach((x) => {
    sumBal += nativeAmount(x);
  });
  let sumUn = 0;
  unbonding.value?.forEach((x) => {
    x.entries?.forEach((y) => {
      sumUn += format.tokenAmountNumber({ amount: y.balance, denom: stakingStore.params.bond_denom });
    });
  });
  return [sumBal, sumDel, sumRew, sumUn];
});

// same colours as the icons in the list next to the chart
const parts = computed(() =>
  [
    ['account.balance', 'info'],
    ['account.delegation', 'warning'],
    ['account.rewards', 'success'],
    ['account.unbonding', 'error'],
  ].map(([label, color], i) => ({
    label: t(label),
    color: `var(--color-${color})`,
    value: totalAmountByCategory.value[i],
  }))
);

const totalAmount = computed(() => {
  return totalAmountByCategory.value.reduce((p, c) => c + p, 0);
});

const totalValue = computed(() => {
  let value = 0;
  delegations.value?.forEach((x) => {
    value += format.tokenValueNumber(x.balance);
  });
  rewards.value?.total?.forEach((x) => {
    value += format.tokenValueNumber(x);
  });
  balances.value?.forEach((x) => {
    value += format.tokenValueNumber(x);
  });
  unbonding.value?.forEach((x) => {
    x.entries?.forEach((y) => {
      value += format.tokenValueNumber({ amount: y.balance, denom: stakingStore.params.bond_denom });
    });
  });
  return format.formatNumber(value, '0,0.00');
});

// neorinth1… and 0x… are two spellings of the same account
function asEvmAddress(address: string): string | undefined {
  if (EVM_ADDRESS_RE.test(address)) return address;
  try {
    return toEth(address);
  } catch {
    return undefined;
  }
}

function loadAccount(address: string) {
  blockchain.rpc.getAuthAccount(address).then((x) => {
    account.value = x.account;
  });
  loadSent();
  loadReceived();
  blockchain.rpc.getDistributionDelegatorRewards(address).then((x) => {
    rewards.value = x;
  });
  blockchain.rpc.getStakingDelegations(address).then((x) => {
    delegations.value = x.delegation_responses;
  });
  // Every address has balances, if only empty ones: an error here means the node did not answer
  failed.value = false;
  blockchain.rpc
    .getBankBalances(address)
    .then((x) => {
      balances.value = x.balances;
    })
    .catch(() => {
      failed.value = true;
    });
  blockchain.rpc.getStakingDelegatorUnbonding(address).then((x) => {
    unbonding.value = x.unbonding_responses;
    unbondingTotal.value = (x.unbonding_responses || []).flatMap((y) => y.entries).reduce((sum, z) => sum + Number(z.balance), 0);
  });

  ofacSanctioned.value = false;
  const evmAddress = asEvmAddress(address);
  if (evmAddress) {
    // Best effort: never blocks or breaks the page; only a positive match is shown.
    isOfacSanctionedEvm(evmAddress).then((listed) => {
      if (props.address === address) ofacSanctioned.value = listed;
    });
  }
}

function pageRequest(p: number) {
  const page = new PageRequest();
  page.setPageSize(PAGE);
  page.setPage(p);
  return page;
}
function loadSent(p = 1) {
  blockchain.rpc.getTxsBySender(props.address, pageRequest(p)).then((x) => {
    txs.value = x.tx_responses;
    sentTotal.value = x.pagination?.total || '';
  });
}
function loadReceived(p = 1) {
  blockchain.rpc
    .getTxs("?events=coin_received.receiver='{address}'", { address: props.address }, pageRequest(p))
    .then((x) => {
      recentReceived.value = x.tx_responses;
      receivedTotal.value = x.pagination?.total || '';
    });
}

function updateEvent() {
  loadAccount(props.address);
}

async function copyAddress() {
  await navigator.clipboard.writeText(props.address);
  addressCopied.value = true;
  window.setTimeout(() => (addressCopied.value = false), 1200);
}

async function copyPublicKey(value: string) {
  await navigator.clipboard.writeText(value);
  publicKeyCopied.value = true;
  window.setTimeout(() => (publicKeyCopied.value = false), 1200);
}

async function copyTxHash(hash: string) {
  await navigator.clipboard.writeText(hash);
  copiedTxHash.value = hash;
  window.setTimeout(() => {
    if (copiedTxHash.value === hash) copiedTxHash.value = '';
  }, 1200);
}

// What this address received. The first event is usually the fee, which goes to somebody else.
function mapAmount(events: { type: string; attributes: { key: string; value: string }[] }[]) {
  const value = (e: { attributes: { key: string; value: string }[] }, key: string) =>
    e.attributes.find((a) => a.key === key)?.value;
  return (events || [])
    .filter((e) => e.type === 'coin_received' && value(e, 'receiver') === props.address)
    .map((e) => value(e, 'amount'))
    .filter(Boolean)
    .map((x) => format.formatTokens(x!.split(',').map((c) => ({ amount: c.match(/^\d+/)?.[0] || '0', denom: c.replace(/^\d+/, '') })), true, '0,0.[0000]'));
}
</script>
<template>
  <div v-if="account">
    <!-- address -->
    <div class="bg-base-100 px-4 pt-3 pb-4 rounded mb-4 shadow">
      <div class="flex items-center">
        <!-- img -->
        <button
          type="button"
          class="inline-flex relative w-11 h-11 rounded-md"
          :aria-label="$t('ui.show_qr')"
          @click="addressQrModal = true"
        >
          <div class="w-11 h-11 absolute rounded-md opacity-10 bg-primary"></div>
          <div class="w-full inline-flex items-center align-middle flex-none justify-center">
            <Icon icon="mdi-qrcode" class="text-primary" style="width: 27px; height: 27px" />
          </div>
        </button>
        <!-- content -->
        <div class="flex flex-1 flex-col truncate pl-4">
          <h2 class="text-sm card-title">{{ $t('account.address') }}:</h2>
          <div class="flex items-center gap-1 overflow-hidden">
            <span class="text-xs truncate">{{ address }}</span>
            <button
              type="button"
              class="btn btn-ghost btn-xs shrink-0"
              :aria-label="addressCopied ? $t('ui.copied') : $t('ui.copy_address')"
              @click="copyAddress"
            >
              <Icon :icon="addressCopied ? 'mdi-check' : 'mdi-content-copy'" class="text-sm" />
            </button>
          </div>
          <div v-if="ofacSanctioned" class="mt-1">
            <span
              class="badge badge-error badge-sm gap-1"
              :title="$t('ui.ofac_tip')"
            >
              <Icon icon="mdi-alert" class="h-3 w-3" />
              {{ $t('ui.ofac') }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <input v-model="addressQrModal" type="checkbox" class="modal-toggle" />
    <div class="modal" role="dialog" aria-labelledby="address-qr-title">
      <div class="modal-box max-w-sm text-center">
        <div class="flex items-center justify-between">
          <h2 id="address-qr-title" class="text-xl font-semibold">{{ $t('staking.account_addr') }}</h2>
          <button
            type="button"
            class="btn btn-circle btn-ghost btn-sm"
            :aria-label="$t('ui.close')"
            @click="addressQrModal = false"
          >
            ✕
          </button>
        </div>
        <img :src="addressQrCode" alt="Account address QR code" class="mx-auto my-6 h-64 w-64 rounded" />
        <button type="button" class="flex w-full items-center justify-center gap-2 break-all text-sm" @click="copyAddress">
          <span>{{ address }}</span>
          <Icon :icon="addressCopied ? 'mdi-check' : 'mdi-content-copy'" class="shrink-0" />
        </button>
      </div>
      <button type="button" class="modal-backdrop" :aria-label="$t('ui.close')" @click="addressQrModal = false"></button>
    </div>

    <p v-if="failed" class="alert alert-error mb-4" role="alert">{{ $t('ui.node_failed') }}</p>

    <!-- Assets -->
    <div class="bg-base-100 px-4 pt-3 pb-4 rounded mb-4 shadow">
      <div class="flex flex-wrap justify-between gap-x-2">
        <h2 class="card-title mb-4">{{ $t('account.assets') }}</h2>
        <!-- button -->
        <div class="flex justify-end mb-4 md:!pr-5">
          <label class="btn btn-primary btn-sm mr-2" @click="dialog.open('send', {}, updateEvent)">{{
            $t('account.btn_send')
          }}</label>
          <label
            class="btn btn-primary btn-sm"
            @click="
              dialog.open(
                'transfer',
                {
                  chain_name: blockchain.current?.prettyName,
                },
                updateEvent
              )
            "
            >{{ $t('account.btn_transfer') }}</label
          >
        </div>
      </div>
      <div class="grid md:!grid-cols-3">
        <div class="md:!col-span-1">
          <ShareChart :parts="parts" />
        </div>
        <div class="mt-4 md:!col-span-2 md:!mt-0 md:!ml-4">
          <!-- list-->
          <div class="">
            <!--balances  -->
            <div class="flex items-center px-4 mb-2" v-for="(balanceItem, index) in balances" :key="index">
              <div class="w-9 h-9 rounded overflow-hidden flex items-center justify-center relative mr-4">
                <Icon icon="mdi-account-cash" class="text-info" size="20" />
                <div class="absolute top-0 bottom-0 left-0 right-0 bg-info opacity-20"></div>
              </div>
              <div class="flex-1">
                <div class="text-sm font-semibold">
                  {{ format.formatToken(balanceItem, true, '0,0.[000000]') }}
                </div>
                <div class="text-xs">
                  {{ format.calculatePercent(nativeAmount(balanceItem), totalAmount) }}
                </div>
              </div>
              <div v-if="format.tokenValueNumber(balanceItem)" class="text-xs truncate relative py-1 px-3 rounded-full w-fit text-primary mr-2">
                <span class="inset-x-0 inset-y-0 opacity-10 absolute bg-primary dark:invert text-sm"></span>
                ${{ format.tokenValue(balanceItem) }}
              </div>
            </div>
            <!--delegations  -->
            <div class="flex items-center px-4 mb-2" v-for="(delegationItem, index) in delegations" :key="index">
              <div class="w-9 h-9 rounded overflow-hidden flex items-center justify-center relative mr-4">
                <Icon icon="mdi-user-clock" class="text-warning" size="20" />
                <div class="absolute top-0 bottom-0 left-0 right-0 bg-warning opacity-20"></div>
              </div>
              <div class="flex-1">
                <div class="text-sm font-semibold">
                  {{ format.formatToken(delegationItem?.balance, true, '0,0.[000000]') }}
                </div>
                <div class="text-xs">
                  {{ format.calculatePercent(nativeAmount(delegationItem?.balance), totalAmount) }}
                </div>
              </div>
              <div v-if="format.tokenValueNumber(delegationItem?.balance)" class="text-xs truncate relative py-1 px-3 rounded-full w-fit text-primary mr-2">
                <span class="inset-x-0 inset-y-0 opacity-10 absolute bg-primary dark:invert text-sm"></span>
                ${{ format.tokenValue(delegationItem?.balance) }}
              </div>
            </div>
            <!-- rewards.total -->
            <div class="flex items-center px-4 mb-2" v-for="(rewardItem, index) in rewards.total" :key="index">
              <div class="w-9 h-9 rounded overflow-hidden flex items-center justify-center relative mr-4">
                <Icon icon="mdi-account-arrow-up" class="text-success" size="20" />
                <div class="absolute top-0 bottom-0 left-0 right-0 bg-success opacity-20"></div>
              </div>
              <div class="flex-1">
                <div class="text-sm font-semibold">
                  {{ format.formatToken(rewardItem, true, '0,0.[000000]') }}
                </div>
                <div class="text-xs">
                  {{ format.calculatePercent(nativeAmount(rewardItem), totalAmount) }}
                </div>
              </div>
              <div v-if="format.tokenValueNumber(rewardItem)" class="text-xs truncate relative py-1 px-3 rounded-full w-fit text-primary mr-2">
                <span class="inset-x-0 inset-y-0 opacity-10 absolute bg-primary dark:invert text-sm"></span>${{
                  format.tokenValue(rewardItem)
                }}
              </div>
            </div>
            <!-- mdi-account-arrow-right -->
            <div class="flex items-center px-4">
              <div class="w-9 h-9 rounded overflow-hidden flex items-center justify-center relative mr-4">
                <Icon icon="mdi-account-arrow-right" class="text-error" size="20" />
                <div class="absolute top-0 bottom-0 left-0 right-0 bg-error opacity-20"></div>
              </div>
              <div class="flex-1">
                <div class="text-sm font-semibold">
                  {{
format.formatToken({ amount: String(unbondingTotal), denom: stakingStore.params.bond_denom }, true, '0,0.[000000]')
                  }}
                </div>
                <div class="text-xs">
                  {{
                    format.calculatePercent(
                      format.tokenAmountNumber({
                        amount: String(unbondingTotal),
                        denom: stakingStore.params.bond_denom,
                      }),
                      totalAmount
                    )
                  }}
                </div>
              </div>
              <div v-if="format.tokenValueNumber({ amount: String(unbondingTotal), denom: stakingStore.params.bond_denom })" class="text-xs truncate relative py-1 px-3 rounded-full w-fit text-primary mr-2">
                <span class="inset-x-0 inset-y-0 opacity-10 absolute bg-primary dark:invert"></span>
                ${{
                  format.tokenValue({
                    amount: String(unbondingTotal),
                    denom: stakingStore.params.bond_denom,
                  })
                }}
              </div>
            </div>
          </div>
          <div
            v-if="totalValue && totalValue !== '0.00'"
            class="mt-4 text-lg font-semibold mr-5 pl-5 border-t pt-4 text-right"
          >
            {{ $t('account.total_value') }}: ${{ totalValue }}
          </div>
        </div>
      </div>
    </div>

    <!-- Delegations -->
    <div class="bg-base-100 px-4 pt-3 pb-4 rounded mb-4 shadow">
      <div class="flex justify-between">
        <h2 class="card-title mb-4">{{ $t('account.delegations') }}</h2>
        <div class="flex justify-end mb-4">
          <label class="btn btn-primary btn-sm mr-2" @click="dialog.open('delegate', {}, updateEvent)">{{
            $t('account.btn_delegate')
          }}</label>
          <label class="btn btn-primary btn-sm" @click="dialog.open('withdraw', {}, updateEvent)">{{
            $t('account.btn_withdraw')
          }}</label>
        </div>
      </div>
      <div class="overflow-x-auto">
        <table class="table w-full text-sm table-zebra">
          <thead>
            <tr>
              <th class="py-3">{{ $t('account.validator') }}</th>
              <th class="py-3">{{ $t('account.delegation') }}</th>
              <th class="py-3">{{ $t('account.rewards') }}</th>
              <th class="py-3">{{ $t('account.action') }}</th>
            </tr>
          </thead>
          <tbody class="text-sm">
            <tr v-if="delegations.length === 0">
              <td colspan="10">
                <div class="text-center">{{ $t('account.no_delegations') }}</div>
              </td>
            </tr>
            <tr v-for="(v, index) in delegations" :key="index">
              <td class="text-caption text-primary py-3">
                <RouterLink :to="`/${chain}/staking/${v.delegation.validator_address}`">{{
                  format.validatorFromBech32(v.delegation.validator_address) || v.delegation.validator_address
                }}</RouterLink>
              </td>
              <td class="py-3">
                {{ format.formatToken(v.balance, true, '0,0.[000000]') }}
              </td>
              <td class="py-3">
                {{
                  format.formatTokens(
                    rewards?.rewards?.find((x) => x.validator_address === v.delegation.validator_address)?.reward
                  )
                }}
              </td>
              <td class="py-3">
                <div v-if="v.balance" class="flex justify-end">
                  <label
                    class="btn btn-primary btn-xs mr-2"
                    @click="
                      dialog.open(
                        'delegate',
                        {
                          validator_address: v.delegation.validator_address,
                        },
                        updateEvent
                      )
                    "
                    >{{ $t('account.btn_delegate') }}</label
                  >
                  <label
                    class="btn btn-primary btn-xs mr-2"
                    @click="
                      dialog.open(
                        'redelegate',
                        {
                          validator_address: v.delegation.validator_address,
                        },
                        updateEvent
                      )
                    "
                    >{{ $t('account.btn_redelegate') }}</label
                  >
                  <label
                    class="btn btn-primary btn-xs"
                    @click="
                      dialog.open(
                        'unbond',
                        {
                          validator_address: v.delegation.validator_address,
                        },
                        updateEvent
                      )
                    "
                    >{{ $t('account.btn_unbond') }}</label
                  >
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Unbonding Delegations -->
    <div class="bg-base-100 px-4 pt-3 pb-4 rounded mb-4 shadow" v-if="unbonding && unbonding.length > 0">
      <h2 class="card-title mb-4">{{ $t('account.unbonding_delegations') }}</h2>
      <div class="overflow-x-auto">
        <table class="table text-sm w-full">
          <thead>
            <tr>
              <th class="py-3">{{ $t('account.creation_height') }}</th>
              <th class="py-3">{{ $t('account.initial_balance') }}</th>
              <th class="py-3">{{ $t('account.balance') }}</th>
              <th class="py-3">{{ $t('account.completion_time') }}</th>
            </tr>
          </thead>
          <tbody class="text-sm" v-for="(v, index) in unbonding" :key="index">
            <tr>
              <td class="text-caption text-primary py-3 bg-slate-200" colspan="10">
                <RouterLink :to="`/${chain}/staking/${v.validator_address}`">{{ v.validator_address }}</RouterLink>
              </td>
            </tr>
            <tr v-for="entry in v.entries">
              <td class="py-3">{{ entry.creation_height }}</td>
              <td class="py-3">
                {{
                  format.formatToken(
                    {
                      amount: entry.initial_balance,
                      denom: stakingStore.params.bond_denom,
                    },
                    true,
                    '0,0.[00]'
                  )
                }}
              </td>
              <td class="py-3">
                {{
                  format.formatToken(
                    {
                      amount: entry.balance,
                      denom: stakingStore.params.bond_denom,
                    },
                    true,
                    '0,0.[00]'
                  )
                }}
              </td>
              <td class="py-3">
                <Countdown :time="new Date(entry.completion_time).getTime() - new Date().getTime()" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Transactions -->
    <div class="bg-base-100 px-4 pt-3 pb-4 rounded mb-4 shadow">
      <h2 class="card-title mb-4">{{ $t('account.transactions') }}</h2>
      <div class="overflow-x-auto">
        <table class="table w-full text-sm">
          <thead>
            <tr>
              <th class="py-3">{{ $t('account.height') }}</th>
              <th class="py-3">{{ $t('account.hash') }}</th>
              <th class="py-3">{{ $t('account.messages') }}</th>
              <th class="py-3">{{ $t('account.time') }}</th>
            </tr>
          </thead>
          <tbody class="text-sm">
            <tr v-if="txs.length === 0">
              <td colspan="10">
                <div class="text-center">{{ $t('account.no_transactions') }}</div>
              </td>
            </tr>
            <tr v-for="(v, index) in txs" :key="index">
              <td class="text-sm py-3">
                <RouterLink
                  :to="`/${chain}/block/${v.height}`"
                  class="text-primary"
                  >{{ v.height }}</RouterLink
                >
              </td>
              <td class="truncate py-3" style="max-width: 200px">
                <div class="flex items-center gap-1 overflow-hidden">
                  <RouterLink
                    :to="`/${chain}/tx/${v.txhash}`"
                    class="truncate text-primary"
                    :title="v.txhash"
                  >
                    {{ v.txhash }}
                  </RouterLink>
                  <button
                    type="button"
                    class="btn btn-ghost btn-xs shrink-0"
                    :aria-label="copiedTxHash === v.txhash ? $t('ui.copied') : $t('ui.copy_hash')"
                    @click="copyTxHash(v.txhash)"
                  >
                    <Icon :icon="copiedTxHash === v.txhash ? 'mdi-check' : 'mdi-content-copy'" class="h-4 w-4" />
                  </button>
                </div>
              </td>
              <td class="flex items-center py-3">
                <div class="mr-2">
                  {{ format.messages(v.tx.body.messages) }}
                </div>
                <Icon v-if="!txError(v)" icon="mdi-check" class="text-success text-lg" />
                <Icon v-else icon="mdi-multiply" class="text-error text-lg" />
              </td>
              <td class="py-3">
                {{ format.toLocaleDate(v.timestamp) }}
                <span class="text-xs">({{ format.toDay(v.timestamp, 'from') }})</span>
              </td>
            </tr>
          </tbody>
        </table>
        <PaginationBar v-if="Number(sentTotal) > PAGE" :total="sentTotal" :limit="PAGE" :callback="loadSent" />
      </div>
    </div>

    <!-- Received -->
    <div class="bg-base-100 px-4 pt-3 pb-4 rounded mb-4 shadow">
      <h2 class="card-title mb-4">{{ $t('account.received') }}</h2>
      <div class="overflow-x-auto">
        <table class="table w-full text-sm">
          <thead>
            <tr>
              <th class="py-3">{{ $t('account.height') }}</th>
              <th class="py-3">{{ $t('account.hash') }}</th>
              <th class="py-3">{{ $t('account.amount') }}</th>
              <th class="py-3">{{ $t('account.time') }}</th>
            </tr>
          </thead>
          <tbody class="text-sm">
            <tr v-if="recentReceived.length === 0">
              <td colspan="10">
                <div class="text-center">{{ $t('account.no_transactions') }}</div>
              </td>
            </tr>
            <tr v-for="(v, index) in recentReceived" :key="index">
              <td class="text-sm py-3">
                <RouterLink
                  :to="`/${chain}/block/${v.height}`"
                  class="text-primary"
                  >{{ v.height }}</RouterLink
                >
              </td>
              <td class="truncate py-3" style="max-width: 200px">
                <div class="flex items-center gap-1 overflow-hidden">
                  <RouterLink
                    :to="`/${chain}/tx/${v.txhash}`"
                    class="truncate text-primary"
                    :title="v.txhash"
                  >
                    {{ v.txhash }}
                  </RouterLink>
                  <button
                    type="button"
                    class="btn btn-ghost btn-xs shrink-0"
                    :aria-label="copiedTxHash === v.txhash ? $t('ui.copied') : $t('ui.copy_hash')"
                    @click="copyTxHash(v.txhash)"
                  >
                    <Icon :icon="copiedTxHash === v.txhash ? 'mdi-check' : 'mdi-content-copy'" class="h-4 w-4" />
                  </button>
                </div>
              </td>
              <td class="flex items-center py-3">
                <div class="mr-2">
                  {{ mapAmount(v.events)?.join(', ') }}
                </div>
                <Icon v-if="!txError(v)" icon="mdi-check" class="text-success text-lg" />
                <Icon v-else icon="mdi-multiply" class="text-error text-lg" />
              </td>
              <td class="py-3">
                {{ format.toLocaleDate(v.timestamp) }}
                <span class="text-xs">({{ format.toDay(v.timestamp, 'from') }})</span>
              </td>
            </tr>
          </tbody>
        </table>
        <PaginationBar v-if="Number(receivedTotal) > PAGE" :total="receivedTotal" :limit="PAGE" :callback="loadReceived" />
      </div>
    </div>

    <!-- Account -->
    <div class="bg-base-100 px-4 pt-3 pb-4 rounded mb-4 shadow">
      <h2 class="card-title mb-4">{{ $t('account.acc') }}</h2>
      <div class="overflow-x-auto">
        <table class="table w-full text-sm">
          <tbody>
            <template v-for="(value, key) in account" :key="key">
              <template v-if="key === 'pub_key' && value && typeof value === 'object' && typeof value.key === 'string'">
                <tr>
                  <td class="w-1/5 capitalize">{{ $t('ui.key_type') }}</td>
                  <td>{{ value['@type'] }}</td>
                </tr>
                <tr>
                  <td class="w-1/5 capitalize">{{ $t('account.pub_key') }}</td>
                  <td>
                    <div class="flex items-center gap-2">
                      <span class="break-all">{{ value.key }}</span>
                      <button
                        type="button"
                        class="btn btn-ghost btn-xs shrink-0"
                        :aria-label="publicKeyCopied ? $t('ui.copied') : $t('ui.copy_key')"
                        :title="publicKeyCopied ? $t('ui.copied') : $t('ui.copy_key')"
                        @click="copyPublicKey(value.key)"
                      >
                        <Icon :icon="publicKeyCopied ? 'mdi-check' : 'mdi-content-copy'" class="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              </template>
              <tr v-else-if="key === 'address'">
                <td class="w-1/5 capitalize">{{ $t('account.address') }}</td>
                <td>
                  <div class="flex items-center gap-2">
                    <span class="break-all">{{ value }}</span>
                    <button
                      type="button"
                      class="btn btn-ghost btn-xs shrink-0"
                      :aria-label="addressCopied ? $t('ui.copied') : $t('ui.copy_address')"
                      :title="addressCopied ? $t('ui.copied') : $t('ui.copy_address')"
                      @click="copyAddress"
                    >
                      <Icon :icon="addressCopied ? 'mdi-check' : 'mdi-content-copy'" class="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-else>
                <td class="w-1/5 capitalize">{{ String(key).replaceAll('_', ' ') }}</td>
                <td><DynamicComponent :value="value" /></td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>
  </div>
  <div v-else class="text-no text-sm">{{ $t('account.error') }}</div>
</template>
