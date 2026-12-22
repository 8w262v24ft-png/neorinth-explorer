<script setup lang="ts">
import ConnectWallet from '@/wallet/ConnectWallet.vue';
import { useWalletStore, useStorageStore } from '@/stores';
import { Icon } from '@iconify/vue';
import { ref, computed } from 'vue';

const walletStore = useWalletStore();
const storageStore = useStorageStore();
let showCopyToast = ref(0);
async function copyAdress(address: string) {
  try {
    await navigator.clipboard.writeText(address);
    showCopyToast.value = 1;
    setTimeout(() => {
      showCopyToast.value = 0;
    }, 1000);
  } catch (err) {
    showCopyToast.value = 2;
    setTimeout(() => {
      showCopyToast.value = 0;
    }, 1000);
  }
}
const tipMsg = computed(() => {
  return showCopyToast.value === 2
    ? 'ui.copy_failed'
    : 'ui.copied';
});
</script>

<template>
  <div class="dropdown dropdown-hover dropdown-end">
    <label
      tabindex="0"
      class="btn btn-sm btn-primary m-1 truncate !inline-flex text-xs md:!text-sm"
    >
      <Icon icon="mdi:wallet" />
      <span class="ml-1 hidden md:!block"> {{ walletStore.shortAddress || 'Wallet' }}</span>
    </label>
    <div
      tabindex="0"
      class="dropdown-content menu shadow p-2 bg-base-100 rounded w-52 md:!w-64 overflow-auto"
    >
      <label
        v-if="!walletStore?.currentAddress"
        for="NeorinthConnectWallet"
        class="btn btn-sm btn-primary"
      >
        <Icon icon="mdi:wallet" /><span class="ml-1 block">{{ $t('connect.title') }}</span>
      </label>
      <div class="px-2 mb-1 text-base-content/70 font-semibold">
        {{ walletStore.connectedWallet?.wallet }}
      </div>
      <div>
        <a
          v-if="walletStore.currentAddress"
          class="block py-2 px-2 hover:bg-active rounded cursor-pointer"
          style="overflow-wrap: anywhere"
          @click="copyAdress(walletStore.currentAddress)"
        >
          {{ walletStore.currentAddress }}
        </a>
        <div class="divider mt-1 mb-1"></div>
        <RouterLink to="/wallet/accounts">
          <div
            class="block py-2 px-2 hover:!bg-base-200 rounded cursor-pointer"
          >
            {{ $t('ui.accounts') }}
          </div>
        </RouterLink>
        <RouterLink to="/wallet/portfolio">
          <div
            class="block py-2 px-2 hover:!bg-base-200 rounded cursor-pointer"
          >
            {{ $t('portfolio.title') }}
          </div>
        </RouterLink>
        <div class="divider mt-1 mb-1"></div>
        <div class="flex items-center justify-between py-2 px-2 text-sm">
          <span class="text-xs">{{ $t('ui.persist') }}</span>
          <input
            type="checkbox"
            class="toggle toggle-xs"
            :checked="!storageStore.isSession"
            @change="storageStore.toggle()"
          />
        </div>
        <div v-if="walletStore.currentAddress" class="divider mt-1 mb-1"></div>
        <a
          v-if="walletStore.currentAddress"
          class="block py-2 px-2 hover:bg-active rounded cursor-pointer"
          @click="walletStore.disconnect()"
          >{{ $t('ui.disconnect') }}</a
        >
      </div>
    </div>
    <div class="toast" v-show="showCopyToast === 1">
      <div class="alert alert-success">
        <div class="text-xs md:!text-sm">
          <span>{{ $t(tipMsg) }}</span>
        </div>
      </div>
    </div>
    <div class="toast" v-show="showCopyToast === 2">
      <div class="alert alert-error">
        <div class="text-xs md:!text-sm">
          <span>{{ $t(tipMsg) }}</span>
        </div>
      </div>
    </div>
  </div>
  <Teleport to="body">
    <ConnectWallet />
  </Teleport>
</template>
