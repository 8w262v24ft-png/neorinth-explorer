<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { Icon } from '@iconify/vue';
import { useDashboard, useBlockchain } from '@/stores';
import type { ChainConfig } from '@/types/chaindata';
import { addToKeplr, keplrChainInfo } from '@/libs/keplr';

// Angaben für MetaMask. Ohne Block-Explorer: MetaMask verlinkt dort auf /tx/0x…, diese Adressen gibt es hier nicht.
// Kürzel: MetaMask lehnt mehr als 6 Zeichen ab, darum nicht NEORINTH. Dasselbe steht in neorinthNetz() im Widget.
const EVM = { name: 'Neorinth', rpc: 'https://evm.neorinth.io', chainId: 120890, symbol: 'NEORIN', decimals: 18 };

const { t } = useI18n();
const metamask = ref({ ok: false, text: '' });
const keplr = ref({ ok: false, text: '' });
const openInMetamask = ref('');
const copied = ref('');
const conf = ref('');
const dashboard = useDashboard();
const selected = ref({} as ChainConfig);

onMounted(() => {
  const chainStore = useBlockchain();
  selected.value = chainStore.current || Object.values(dashboard.chains)[0];
  keplrChainInfo(selected.value)
    .then((info) => (conf.value = JSON.stringify(info, null, 2)))
    .catch((e) => console.warn(e));
  // Am Handy gibt es MetaMask nur in der App: die Seite dort öffnen
  setTimeout(() => {
    if (!(window as any).ethereum && /android|iphone|ipad|mobile/i.test(navigator.userAgent)) {
      openInMetamask.value = `https://metamask.app.link/dapp/${location.host}/wallet/suggest`;
    }
  }, 500);
});

function message(e: any) {
  return e?.code === 4001 || /reject/i.test(e?.message || '') ? t('wallet_setup.rejected') : e?.message || String(e);
}

async function addToMetamask() {
  const ethereum = (window as any).ethereum;
  if (!ethereum) {
    metamask.value = { ok: false, text: t('wallet_setup.no_metamask') };
    return;
  }
  metamask.value = { ok: false, text: '' };
  const chainId = `0x${EVM.chainId.toString(16)}`;
  try {
    // Schon eingerichtet? Dann nur umschalten.
    try {
      await ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
      metamask.value = { ok: true, text: t('wallet_setup.done_metamask') };
      return;
    } catch (e: any) {
      if (e?.code === 4001) throw e;
    }
    await ethereum.request({
      method: 'wallet_addEthereumChain',
      params: [
        {
          chainId,
          chainName: EVM.name,
          rpcUrls: [EVM.rpc],
          nativeCurrency: { name: EVM.name, symbol: EVM.symbol, decimals: EVM.decimals },
        },
      ],
    });
    metamask.value = { ok: true, text: t('wallet_setup.done_metamask') };
  } catch (e) {
    metamask.value = { ok: false, text: message(e) };
  }
}

async function setupKeplr() {
  keplr.value = { ok: false, text: '' };
  try {
    await addToKeplr(selected.value);
    keplr.value = { ok: true, text: t('wallet_setup.done_keplr') };
  } catch (e) {
    keplr.value = { ok: false, text: message(e) };
  }
}

async function copy(value: string) {
  await navigator.clipboard.writeText(value);
  copied.value = value;
  setTimeout(() => (copied.value = ''), 1500);
}

const fields = [
  ['network', EVM.name],
  ['rpc', EVM.rpc],
  ['chain_id', String(EVM.chainId)],
  ['symbol', EVM.symbol],
];
</script>

<template>
  <div>
    <h1 class="text-2xl font-semibold text-main">{{ $t('wallet_setup.title') }}</h1>
    <p class="text-secondary mt-1 mb-5">{{ $t('wallet_setup.intro') }}</p>

    <div class="grid gap-4 lg:grid-cols-2 items-start">
      <section class="bg-base-100 rounded shadow p-5">
        <div class="flex items-center gap-3">
          <img src="/widget/logos/metamask.png" alt="" class="w-10 h-10" />
          <h2 class="text-lg font-semibold text-main">MetaMask</h2>
        </div>
        <a v-if="openInMetamask" :href="openInMetamask" class="btn btn-primary w-full mt-5">
          {{ $t('wallet_setup.open_metamask') }}
        </a>
        <button v-else class="btn btn-primary w-full mt-5" @click="addToMetamask">
          {{ $t('wallet_setup.add_metamask') }}
        </button>
        <p v-if="metamask.text" class="mt-3 text-sm" :class="metamask.ok ? 'text-success' : 'text-error'" role="status">
          {{ metamask.text }}
        </p>

        <h3 class="mt-6 mb-1 font-medium text-main">{{ $t('wallet_setup.manual') }}</h3>
        <dl>
          <div
            v-for="[key, value] in fields"
            :key="key"
            class="flex items-center gap-3 py-2 border-b border-line last:border-0"
          >
            <div class="min-w-0 flex-1">
              <dt class="text-xs text-secondary">{{ $t(`wallet_setup.${key}`) }}</dt>
              <dd class="text-main break-all">{{ value }}</dd>
            </div>
            <button
              class="btn btn-ghost btn-sm btn-square"
              :aria-label="`${$t('wallet_setup.copy')}: ${$t(`wallet_setup.${key}`)}`"
              @click="copy(value)"
            >
              <Icon v-if="copied === value" icon="mdi:check" class="text-lg text-success" />
              <Icon v-else icon="mdi:content-copy" class="text-lg" />
            </button>
          </div>
        </dl>
      </section>

      <section class="bg-base-100 rounded shadow p-5">
        <div class="flex items-center gap-3">
          <img src="/widget/logos/keplr-logo.svg" alt="" class="w-10 h-10" />
          <h2 class="text-lg font-semibold text-main">Keplr</h2>
        </div>
        <button class="btn btn-primary w-full mt-5" @click="setupKeplr">{{ $t('wallet_setup.add_keplr') }}</button>
        <p v-if="keplr.text" class="mt-3 text-sm" :class="keplr.ok ? 'text-success' : 'text-error'" role="status">
          {{ keplr.text }}
        </p>

        <details class="mt-6">
          <summary class="cursor-pointer font-medium text-main">{{ $t('wallet_setup.technical') }}</summary>
          <textarea
            :value="conf"
            readonly
            rows="14"
            class="textarea textarea-bordered w-full mt-3 text-xs"
            :aria-label="$t('wallet_setup.technical')"
          ></textarea>
        </details>
      </section>
    </div>
    <p class="text-secondary text-sm mt-5">{{ $t('wallet_setup.warning') }}</p>
  </div>
</template>
