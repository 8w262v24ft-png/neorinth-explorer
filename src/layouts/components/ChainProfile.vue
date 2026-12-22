<script setup lang="ts">
import { useBlockchain, useBaseStore } from '@/stores';
import type { Endpoint } from '@/types/chaindata';
import { useRouter } from 'vue-router';
const chainStore = useBlockchain();
const baseStore = useBaseStore();
chainStore.initial();
const router = useRouter();
function changeEndpoint(item: Endpoint) {
  chainStore.setRestEndpoint(item);
  if (chainStore.current) router.push(`/${chainStore.current.chainName}`);
}
</script>

<template>
  <div class="dropdown dropdown-end">
    <label tabindex="0" class="flex items-center gap-2 px-3 h-9 mr-1 rounded-md cursor-pointer hover:bg-active text-sm">
      <span class="w-2 h-2 rounded-full" :class="baseStore.connected ? 'bg-success' : 'bg-error'"></span>
      <span class="font-medium text-main whitespace-nowrap">{{
        baseStore.connected && baseStore.latest?.block?.header?.height
          ? `#${baseStore.latest.block.header.height}`
          : $t('ui.offline')
      }}</span>
    </label>
    <div tabindex="0" class="dropdown-content z-30 w-72 menu shadow bg-base-100 rounded-box overflow-auto">
      <!-- rest -->
      <div class="px-4 py-2 text-sm text-base-content/60" v-if="chainStore.current?.endpoints?.rest">{{ $t('ui.rest') }}</div>
      <div
        v-for="(item, index) in chainStore.current?.endpoints?.rest"
        class="px-4 py-2 w-full hover:bg-active cursor-pointer"
        :key="index"
        @click="changeEndpoint(item)"
      >
        <div class="flex flex-col">
          <div class="flex items-center justify-between w-full">
            <div class="text-base-content/70 capitalize">
              {{ item.provider }}
            </div>
            <span
              v-if="item.address === chainStore.endpoint?.address"
              class="bg-yes inline-block h-2 w-2 rounded-full"
            />
          </div>
          <div class="text-base-content/60 text-xs whitespace-nowrap">
            {{ item.address }}
          </div>
        </div>
      </div>

      <!-- rest -->
      <div class="px-4 py-2 text-sm text-base-content/60">{{ $t('ui.info') }}</div>
      <div class="w-full">
        <div class="py-2 px-4">
          Chain-ID:
          {{
            baseStore.latest.block?.header.chain_id && baseStore.connected
              ? baseStore.latest.block.header.chain_id
              : 'N/A'
          }}
        </div>
        <div class="py-2 px-4">
          {{ $t('account.height') }}:
          {{
            baseStore.latest.block?.header.height && baseStore.connected ? baseStore.latest.block.header.height : '0'
          }}
        </div>
      </div>
      <!-- bottom-->
      <div class="px-4 py-2">&nbsp;</div>
    </div>
  </div>
</template>
