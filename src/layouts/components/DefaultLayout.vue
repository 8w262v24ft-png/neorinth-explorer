<script lang="ts" setup>
import { Icon } from '@iconify/vue';
import { computed, ref } from 'vue';

// Components
import newFooter from '@/layouts/components/NavFooter.vue';
import NavbarThemeSwitcher from '@/layouts/components/NavbarThemeSwitcher.vue';
import NavbarSearch from '@/layouts/components/NavbarSearch.vue';
import ChainProfile from '@/layouts/components/ChainProfile.vue';

import { useDashboard } from '@/stores/useDashboard';
import { useRoute } from 'vue-router';
import { useBaseStore, useBlockchain } from '@/stores';

import NavBarI18n from './NavBarI18n.vue';
import NavBarWallet from './NavBarWallet.vue';
import type { NavGroup, NavLink } from '../types';
import dayjs from 'dayjs';

const dashboard = useDashboard();
dashboard.initial();
const blockchain = useBlockchain();
blockchain.randomSetupEndpoint();
const baseStore = useBaseStore();

const current = ref(''); // the current chain
const temp = ref('');
blockchain.$subscribe((m, s) => {
  if (current.value === s.chainName && temp.value != s.endpoint.address) {
    temp.value = s.endpoint.address;
    blockchain.initial();
  }
  if (current.value != s.chainName) {
    current.value = s.chainName;
    blockchain.randomSetupEndpoint();
  }
});

const sidebarShow = ref(false);
const route = useRoute();

const ICONS: Record<string, string> = {
  dashboard: 'mdi:home-outline',
  blocks: 'mdi:cube-outline',
  tx: 'mdi:swap-horizontal',
  account: 'mdi:account-multiple-outline',
  staking: 'mdi:layers-outline',
  governance: 'mdi:vote-outline',
  uptime: 'mdi:pulse',
  supply: 'mdi:database-outline',
  ibc: 'mdi:transit-connection-variant',
  parameters: 'mdi:tune-variant',
  consensus: 'mdi:handshake-outline',
  'state-sync': 'mdi:cloud-sync-outline',
  stats: 'mdi:chart-line',
  gas: 'mdi:gas-station-outline',
};
const CHARTS = ['stats', 'gas'];
const PRIMARY = ['dashboard', 'blocks', 'tx', 'account', 'staking', 'governance', 'uptime'];
const moduleOf = (link: NavLink) => String(link.title).replace('module.', '');

// The chain's own pages: the first group of the computed menu, when a chain is selected.
const links = computed(() => {
  const group = blockchain.current ? (blockchain.computedChainMenu[0] as NavGroup) : undefined;
  return (group?.children || []) as NavLink[];
});
const pick = (names: string[]) =>
  names.map((name) => links.value.find((x) => moduleOf(x) === name)).filter((x): x is NavLink => !!x);
const mainLinks = computed(() => pick(PRIMARY));
const groups = computed(() =>
  [
    { id: 'charts', icon: 'mdi:chart-bar', links: pick(CHARTS) },
    {
      id: 'more',
      icon: 'mdi:dots-horizontal',
      links: links.value.filter((x) => ![...PRIMARY, ...CHARTS].includes(moduleOf(x))),
    },
  ].filter((g) => g.links.length)
);
const manyChains = computed(() => dashboard.length > 1);

const pathOf = (link: NavLink) => String((link.to as any)?.path || '').replace(/\/$/, '');
function selected(link: NavLink) {
  const here = route.path.replace(/\/$/, '');
  const path = pathOf(link);
  return here === path || (moduleOf(link) !== 'dashboard' && here.startsWith(`${path}/`));
}
const opened = ref<Record<string, boolean>>({});
const isOpen = (g: { id: string; links: NavLink[] }) => opened.value[g.id] ?? g.links.some(selected);
// the dashboard has its own, larger search field
const isDashboard = computed(() => links.value.some((x) => moduleOf(x) === 'dashboard' && selected(x)));

const blocktime = computed(() => {
  return dayjs(baseStore.latest?.block?.header?.time);
});

const behind = computed(() => {
  const current = dayjs().subtract(10, 'minute');
  return blocktime.value.isBefore(current);
});
</script>

<template>
  <div class="bg-base-100 text-base-content min-h-screen">
    <button
      v-if="sidebarShow"
      type="button"
      class="fixed inset-0 z-40 bg-black/50 xl:!hidden"
      :aria-label="$t('ui.close_menu')"
      @click="sidebarShow = false"
    ></button>
    <!-- sidebar -->
    <aside
      class="w-60 fixed z-50 left-0 top-0 bottom-0 overflow-y-auto bg-base-100 border-r border-line px-3 py-5 flex-col"
      :class="sidebarShow ? 'flex' : 'hidden xl:!flex'"
    >
      <div class="flex items-center justify-between px-3 mb-6">
        <RouterLink to="/" class="flex items-center gap-3 min-w-0" @click="sidebarShow = false">
          <img class="w-8 h-8" src="/neorinth.svg" alt="" />
          <span class="text-lg font-bold text-main truncate">Neorinth</span>
        </RouterLink>
        <button type="button" class="btn btn-ghost btn-sm btn-circle xl:!hidden" :aria-label="$t('ui.close_menu')" @click="sidebarShow = false">
          <Icon icon="mdi-close" class="text-xl" />
        </button>
      </div>

      <nav class="grid gap-0.5">
        <RouterLink
          v-for="el in mainLinks"
          :key="el.title"
          :to="el.to"
          class="nav-item"
          :class="{ 'nav-item-active': selected(el) }"
          @click="sidebarShow = false"
        >
          <Icon :icon="ICONS[moduleOf(el)] || 'mdi:circle-small'" class="text-xl flex-none" />
          <span class="truncate">{{ $t(el.title) }}</span>
        </RouterLink>
        <template v-for="g in groups" :key="g.id">
          <button type="button" class="nav-item" :aria-expanded="isOpen(g)" @click="opened[g.id] = !isOpen(g)">
            <Icon :icon="g.icon" class="text-xl flex-none" />
            <span class="flex-1 text-left">{{ $t(`home.${g.id}`) }}</span>
            <Icon :icon="isOpen(g) ? 'mdi:chevron-up' : 'mdi:chevron-down'" class="text-xl" />
          </button>
          <template v-if="isOpen(g)">
            <RouterLink
              v-for="el in g.links"
              :key="el.title"
              :to="el.to"
              class="nav-item pl-6"
              :class="{ 'nav-item-active': selected(el) }"
              @click="sidebarShow = false"
            >
              <Icon :icon="ICONS[moduleOf(el)] || 'mdi:circle-small'" class="text-xl flex-none" />
              <span class="truncate">{{ $t(el.title) }}</span>
            </RouterLink>
          </template>
        </template>
      </nav>

      <div class="border-t border-line mt-4 pt-4 grid gap-0.5">
        <RouterLink v-if="manyChains" to="/" class="nav-item" @click="sidebarShow = false">
          <Icon icon="mdi:view-grid-outline" class="text-xl flex-none" /><span>{{ $t('module.all_blockchains') }}</span>
        </RouterLink>
        <RouterLink to="/wallet/accounts" class="nav-item" @click="sidebarShow = false">
          <Icon icon="mdi:wallet-outline" class="text-xl flex-none" /><span>Wallet</span>
        </RouterLink>
        <RouterLink to="/wallet/suggest" class="nav-item" @click="sidebarShow = false">
          <Icon icon="mdi:help-circle-outline" class="text-xl flex-none" /><span>{{ $t('wallet_setup.title') }}</span>
        </RouterLink>
      </div>
    </aside>

    <div class="xl:!ml-60">
      <div class="max-w-[1400px] mx-auto px-4 md:!px-8 pt-3">
        <!-- header -->
        <header class="flex flex-wrap items-center gap-x-1 gap-y-2 py-1 mb-4 sticky top-0 z-30 bg-base-100">
          <button type="button" class="btn btn-ghost btn-circle btn-sm xl:!hidden" :aria-label="$t('ui.menu')" @click="sidebarShow = true">
            <Icon icon="mdi-menu" class="text-2xl" />
          </button>
          <NavbarSearch v-if="!isDashboard" class="order-last basis-full min-w-0 md:!order-none md:!basis-0 md:!flex-1 md:!mr-3" />
          <div v-if="isDashboard" class="flex-1"></div>
          <div v-else class="flex-1 md:!hidden"></div>
          <ChainProfile />
          <NavBarI18n class="!inline-block" />
          <NavbarThemeSwitcher class="!inline-block" />
          <NavBarWallet />
        </header>

        <!-- 👉 Pages -->
        <main style="min-height: calc(100vh - 180px)">
        <div v-if="behind" class="alert alert-error mb-4">
          <div class="flex gap-2">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              class="stroke-current shrink-0 w-6 h-6"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              ></path>
            </svg>
            <span
              >{{ $t('pages.out_of_sync') }} {{ blocktime.format() }} ({{
                blocktime.fromNow()
              }})</span
            >
          </div>
        </div>
          <RouterView v-slot="{ Component }">
            <Transition mode="out-in">
              <!-- another address or validator is another page, not the old one with new labels -->
              <Component :is="Component" :key="Object.values($route.params).join('/')" />
            </Transition>
          </RouterView>
        </main>

        <newFooter />
      </div>
    </div>
  </div>
</template>
