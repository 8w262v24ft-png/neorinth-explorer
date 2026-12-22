<script lang="ts" setup>
import { Icon } from '@iconify/vue';
import { useBaseStore, useBlockchain, useFormatter, useTxDialog, useWalletStore, useStakingStore, useParamStore, useGovStore } from '@/stores';
import { LoadingStatus } from '@/stores/useDashboard';
import { onMounted, ref } from 'vue';
import { useIndexModule } from './indexStore';
import { computed, watch } from 'vue';

import CardStatisticsVertical from '@/components/CardStatisticsVertical.vue';
import NavbarSearch from '@/layouts/components/NavbarSearch.vue';
import BlockActivityChart from '@/components/charts/BlockActivityChart.vue';
import BlockCard from '@/components/BlockCard.vue';
import TxList from '@/components/TxList.vue';
import ProposalListItem from '@/components/ProposalListItem.vue';
import ArrayObjectElement from '@/components/dynamic/ArrayObjectElement.vue';
import Loading from '@/components/Loading.vue';

const props = defineProps(['chain']);

const base = useBaseStore();
const totalTxs = ref(0);
const latestBlocks = computed(() => [...base.recents].reverse().slice(0, 5));
watch(
  () => base.recents.length,
  () => base.seedRecents(),
  { immediate: true }
);
const tiles = computed(() => {
  const [height, validators, supply, bonded, inflation, pool] = store.stats;
  const tile = (key: string, icon: string, stats: string) => ({ title: `home.${key}`, icon, stats });
  return [
    tile('height', 'mdi:cube-outline', height.stats),
    tile('block_time', 'mdi:clock-outline', base.recents.length > 1 ? `${(base.blocktime / 1000).toFixed(2)} s` : ''),
    tile('total_txs', 'mdi:swap-horizontal', totalTxs.value ? String(totalTxs.value) : ''),
    tile('validators', 'mdi:shield-check-outline', validators.stats),
    tile('supply', 'mdi:database-outline', supply.stats),
    tile('bonded', 'mdi:lock-outline', bonded.stats),
    tile('inflation', 'mdi:trending-up', inflation.stats),
    tile('pool', 'mdi:bank-outline', pool.stats),
  ];
});

const blockchain = useBlockchain();
const store = useIndexModule();
const walletStore = useWalletStore();
const format = useFormatter();
const dialog = useTxDialog();
const stakingStore = useStakingStore();
const paramStore = useParamStore();
const govStore = useGovStore();
const isAppVersionLoading = computed(
  () => !Array.isArray(paramStore.appVersion?.items) || paramStore.appVersion.items.length === 0
);
const isNodeVersionLoading = computed(
  () => !Array.isArray(paramStore.nodeVersion?.items) || paramStore.nodeVersion.items.length === 0
);
const isProposalsLoading = computed(() => govStore.loading['2'] !== LoadingStatus.Loaded);

onMounted(() => {
  store.loadDashboard();
  walletStore.loadMyAsset();
  paramStore.handleAbciInfo();
});

const currName = ref('');
blockchain.$subscribe((m, s) => {
  if (s.chainName !== currName.value) {
    currName.value = s.chainName;
    store.loadDashboard();
    walletStore.loadMyAsset();
    paramStore.handleAbciInfo();
  }
});
// wallet box
const change = computed(() => {
  const token = walletStore.balanceOfStakingToken;
  return token ? format.priceChanges(token.denom) : 0;
});
const color = computed(() => {
  switch (true) {
    case change.value > 0:
      return 'text-green-600';
    case change.value === 0:
      return 'text-grey-500';
    case change.value < 0:
      return 'text-red-600';
  }
});

function updateState() {
  walletStore.loadMyAsset();
}
</script>

<template>
  <div>
    <section class="hero-band rounded px-5 py-7 md:!px-8 md:!py-9 mb-4">
      <h1 class="text-white text-2xl md:!text-[32px] leading-tight font-semibold mb-4">
        {{ blockchain.current?.prettyName || chain }} {{ $t('home.title') }}
      </h1>
      <NavbarSearch class="max-w-3xl" />
    </section>

    <div class="grid gap-4 xl:!grid-cols-2 mb-4">
      <div class="grid grid-cols-2 gap-2">
        <CardStatisticsVertical v-for="item in tiles" :key="item.title" v-bind="item" :title="$t(item.title)" />
      </div>
      <div class="bg-base-100 rounded p-4"><BlockActivityChart /></div>
    </div>

    <div class="grid gap-4 lg:!grid-cols-[300px_minmax(0,1fr)] items-start mb-4">
      <section class="min-w-0">
        <h2 class="text-lg font-semibold text-main mb-3">{{ $t('home.latest_blocks') }}</h2>
        <div class="grid gap-2">
          <BlockCard v-for="b in latestBlocks" :key="b.block.header.height" :chain="chain" :block="b" />
          <Loading v-if="!latestBlocks.length" />
        </div>
        <RouterLink class="block text-center text-primary font-medium py-3" :to="`/${chain}/block`">{{
          $t('home.all_blocks')
        }}</RouterLink>
      </section>
      <section class="min-w-0 bg-base-100 rounded px-4 pt-4">
        <h2 class="text-lg font-semibold text-main">{{ $t('home.latest_txs') }}</h2>
        <TxList :chain="chain" :limit="6" @total="totalTxs = $event" />
        <RouterLink class="block text-center text-primary font-medium py-3" :to="`/${chain}/tx`">{{
          $t('home.all_txs')
        }}</RouterLink>
      </section>
    </div>


    <div
      v-if="blockchain.supportModule('governance')"
      class="bg-base-100 rounded mt-4 shadow"
    >
      <div class="px-4 pt-4 pb-2 text-lg font-semibold text-main">
        {{ $t('index.active_proposals') }}
      </div>
      <Loading v-if="isProposalsLoading" :bordered="false" />
      <template v-else>
        <div class="px-4 pb-4">
          <ProposalListItem :proposals="store?.proposals" />
        </div>
        <div
          class="pb-8 text-center"
          v-if="store.proposals?.proposals?.length === 0"
        >
          {{ $t('index.no_active_proposals') }}
        </div>
      </template>
    </div>

    <div class="bg-base-100 rounded mt-4 shadow">
      <div class="flex justify-between px-4 pt-4 pb-2 text-lg font-semibold text-main">
        <span class="truncate">{{ walletStore.currentAddress || 'Not Connected' }}</span>
        <RouterLink
          v-if="walletStore.currentAddress"
          class="float-right text-sm cursor-pointert link link-primary no-underline font-medium"
          :to="`/${chain}/account/${walletStore.currentAddress}`"
          >{{ $t('index.more') }}</RouterLink
        >
      </div>
      <div
        class="grid grid-cols-1 md:!grid-cols-4 auto-cols-auto gap-4 px-4 pb-6"
      >
        <div class="bg-base-200  rounded-sm px-4 py-3">
          <div class="text-sm mb-1">{{ $t('account.balance') }}</div>
          <div class="text-lg font-semibold text-main">
            {{ format.formatToken(walletStore.balanceOfStakingToken) }}
          </div>
          <div class="text-sm" :class="color">${{ format.tokenValue(walletStore.balanceOfStakingToken) }}</div>
        </div>
        <div class="bg-base-200  rounded-sm px-4 py-3">
          <div class="text-sm mb-1">{{ $t('module.staking') }}</div>
          <div class="text-lg font-semibold text-main">
            {{ format.formatToken(walletStore.stakingAmount) }}
          </div>
          <div class="text-sm" :class="color">${{ format.tokenValue(walletStore.stakingAmount) }}</div>
        </div>
        <div class="bg-base-200  rounded-sm px-4 py-3">
          <div class="text-sm mb-1">{{ $t('index.reward') }}</div>
          <div class="text-lg font-semibold text-main">
            {{ format.formatToken(walletStore.rewardAmount) }}
          </div>
          <div class="text-sm" :class="color">${{ format.tokenValue(walletStore.rewardAmount) }}</div>
        </div>
        <div class="bg-base-200  rounded-sm px-4 py-3">
          <div class="text-sm mb-1">{{ $t('index.unbonding') }}</div>
          <div class="text-lg font-semibold text-main">
            {{ format.formatToken(walletStore.unbondingAmount) }}
          </div>
          <div class="text-sm" :class="color">${{ format.tokenValue(walletStore.unbondingAmount) }}</div>
        </div>
      </div>

      <div
        v-if="walletStore.delegations.length > 0"
        class="px-4 pb-4 overflow-auto"
      >
        <table class="table table-compact w-full table-zebra">
          <thead>
            <tr>
              <th>{{ $t('account.validator') }}</th>
              <th>{{ $t('account.delegations') }}</th>
              <th>{{ $t('account.rewards') }}</th>
              <th>{{ $t('staking.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, index) in walletStore.delegations" :key="index">
              <td>
                <RouterLink
                  class="link link-primary no-underline"
                  :to="`/${chain}/staking/${item?.delegation?.validator_address}`"
                >
                  {{ format.validatorFromBech32(item?.delegation?.validator_address) }}
                </RouterLink>
              </td>
              <td>{{ format.formatToken(item?.balance) }}</td>
              <td>
                {{
                  format.formatTokens(
                    walletStore?.rewards?.rewards?.find(
                      (el) => el?.validator_address === item?.delegation?.validator_address
                    )?.reward
                  )
                }}
              </td>
              <td>
                <div>
                  <label
                    for="delegate"
                    class="btn !btn-xs !btn-primary btn-ghost rounded-sm mr-2"
                    @click="
                      dialog.open('delegate', { validator_address: item.delegation.validator_address }, updateState)
                    "
                  >
                    {{ $t('account.btn_delegate') }}
                  </label>
                  <label
                    for="withdraw"
                    class="btn !btn-xs !btn-primary btn-ghost rounded-sm"
                    @click="
                      dialog.open('withdraw', { validator_address: item.delegation.validator_address }, updateState)
                    "
                  >
                    {{ $t('index.btn_withdraw_reward') }}
                  </label>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="grid grid-cols-2 gap-4 px-4 pb-6 mt-4">
        <label for="send" class="btn btn-primary" @click="dialog.open('send', {}, updateState)">{{
          $t('account.btn_send')
        }}</label>
        <label
          for="delegate"
          class="btn !bg-transparent !border-primary !text-primary hover:!bg-primary/10"
          @click="dialog.open('delegate', {}, updateState)"
          >{{ $t('account.btn_delegate') }}</label
        >
        <RouterLink to="/wallet/receive" class="btn !bg-transparent !border-primary !text-primary hover:!bg-primary/10 hidden">{{
          $t('index.receive')
        }}</RouterLink>
      </div>
    </div>

    <div class="bg-base-100 rounded mt-4">
      <div class="px-4 pt-4 pb-2 text-lg font-semibold text-main">
        {{ $t('index.app_versions') }}
      </div>
      <!-- Application Version -->
      <Loading v-if="isAppVersionLoading" :bordered="false" />
      <ArrayObjectElement
        v-else
        :value="paramStore.appVersion?.items"
        :thead="false"
      />
      <div class="h-4"></div>
    </div>

    <div class="bg-base-100 rounded mt-4">
      <div class="px-4 pt-4 pb-2 text-lg font-semibold text-main">
        {{ $t('index.node_info') }}
      </div>
      <Loading v-if="isNodeVersionLoading" :bordered="false" />
      <ArrayObjectElement v-else :value="paramStore.nodeVersion?.items" :thead="false" />
      <div class="h-4"></div>
    </div>
  </div>
</template>

<route>
  {
    meta: {
      i18n: 'dashboard',
      order: 1,
    }
  }
</route>
