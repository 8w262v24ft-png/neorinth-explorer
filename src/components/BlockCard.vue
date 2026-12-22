<script lang="ts" setup>
import { Icon } from '@iconify/vue';
import type { PropType } from 'vue';
import { useFormatter } from '@/stores';
import type { Block } from '@/types';

defineProps({
  chain: { type: String, required: true },
  block: { type: Object as PropType<Block>, required: true },
});
const format = useFormatter();
</script>
<template>
  <RouterLink
    class="block rounded p-4 bg-base-100 hover:bg-active text-sm"
    :to="`/${chain}/block/${block.block.header.height}`"
  >
    <div class="flex items-center gap-2 mb-2">
      <Icon icon="mdi:cube-outline" class="text-xl text-secondary" />
      <span class="text-base font-semibold text-primary flex-1">{{ block.block.header.height }}</span>
      <span class="text-secondary whitespace-nowrap">{{ format.toDay(block.block.header.time, 'from') }}</span>
    </div>
    <div class="flex gap-3">
      <span class="text-secondary w-16">Txs</span><span class="text-main">{{ block.block.data.txs.length }}</span>
    </div>
    <div class="flex gap-3">
      <span class="text-secondary w-16">{{ $t('home.proposer') }}</span>
      <span class="text-main truncate">{{ format.validator(block.block.header.proposer_address) || '–' }}</span>
    </div>
  </RouterLink>
</template>
