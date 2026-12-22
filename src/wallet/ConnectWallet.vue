<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Icon } from '@iconify/vue';
import { useBaseStore, useBlockchain, useDashboard, useWalletStore } from '@/stores';
import { connect, errorText, type WalletName } from './wallets';

const { t } = useI18n();
const base = useBaseStore();
const chainStore = useBlockchain();
const walletStore = useWalletStore();
const chain = computed(() => chainStore.current || Object.values(useDashboard().chains)[0]);

const WALLETS: { name: WalletName; label: string; logo: string }[] = [
  { name: 'Keplr', label: 'Keplr', logo: '/logos/keplr.svg' },
  { name: 'Metamask', label: 'MetaMask', logo: '/logos/metamask.png' },
];
const open = ref(false);
const busy = ref(false);
const error = ref('');
const selected = ref<WalletName>('Keplr');

// Extensions can appear after the page has loaded, so look when the dialog opens
function onOpen() {
  error.value = '';
  const w = window as any;
  if (open.value) selected.value = !w.keplr && w.ethereum ? 'Metamask' : 'Keplr';
}

async function run() {
  if (busy.value || !chain.value) return;
  busy.value = true;
  error.value = '';
  try {
    const cosmosAddress = await connect(selected.value, chain.value, base.currentChainId || 'neorinth-1');
    walletStore.setConnectedWallet({ wallet: selected.value, cosmosAddress, hdPath: chainStore.defaultHDPath });
    open.value = false;
  } catch (e) {
    error.value = errorText(e, t);
  }
  busy.value = false;
}
function setup() {
  open.value = false;
  walletStore.suggestChain();
}
</script>

<template>
  <input id="NeorinthConnectWallet" v-model="open" type="checkbox" class="modal-toggle" @change="onOpen" />
  <label for="NeorinthConnectWallet" class="modal cursor-pointer z-[999999]">
    <label class="modal-box p-5" for="">
      <h3 class="text-xl font-semibold text-main">{{ $t('connect.title') }}</h3>
      <div class="bg-base-200 rounded mt-4 p-2 grid gap-1">
        <button
          v-for="w in WALLETS"
          :key="w.name"
          type="button"
          class="flex items-center w-full px-2 py-3 rounded-sm text-left hover:bg-base-300"
          :aria-pressed="w.name === selected"
          @click="selected = w.name"
        >
          <img class="h-10 w-10 bg-white rounded-full mr-4" :src="w.logo" alt="" />
          <span class="text-base font-semibold flex-1 text-main">{{ w.label }}</span>
          <Icon v-if="w.name === selected" icon="mdi:check" class="mr-2 text-xl text-primary" />
        </button>
      </div>
      <p v-if="error" class="text-error mt-3" role="alert">{{ error }}</p>
      <div class="mt-6 flex gap-2">
        <button type="button" class="btn" :title="$t('wallet_setup.title')" :aria-label="$t('wallet_setup.title')" @click="setup">
          <Icon icon="mdi:cog-outline" class="text-lg" />
        </button>
        <button type="button" class="btn btn-primary grow neorinth-connect-confirm" :disabled="busy" @click="run">
          <span v-if="busy" class="loading loading-spinner"></span>
          {{ $t('connect.connect') }}
        </button>
      </div>
    </label>
  </label>
</template>
