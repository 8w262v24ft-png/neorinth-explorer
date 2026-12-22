<script lang="ts" setup>
import { computed } from 'vue';
import { useFormatter } from '@/stores';

const props = defineProps({
  chain: { type: String, required: true },
  address: { type: String, required: true },
});
const format = useFormatter();
const isValidator = computed(() => props.address.includes('valoper1'));
const isHex = computed(() => props.address.startsWith('0x'));
const label = computed(
  () =>
    (isValidator.value && format.validatorFromBech32(props.address)) ||
    `${props.address.slice(0, 12)}…${props.address.slice(-5)}`
);
// Same address, same colours: makes addresses easy to recognise in a list.
const avatar = computed(() => {
  let h = 0;
  for (const c of props.address) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  const angle = (h >>> 17) % 360;
  return `conic-gradient(from ${angle}deg, hsl(${hue} 60% 50%) 50%, hsl(${(hue + 60 + ((h >>> 9) % 120)) % 360} 65% 65%) 0)`;
});
</script>
<template>
  <span class="inline-flex items-center gap-2 min-w-0">
    <i class="w-[18px] h-[18px] rounded-full flex-none" :style="{ background: avatar }"></i>
    <span v-if="isHex" class="truncate">{{ label }}</span>
    <RouterLink
      v-else
      class="text-primary truncate"
      :title="address"
      :to="`/${chain}/${isValidator ? 'staking' : 'account'}/${address}`"
      >{{ label }}</RouterLink
    >
  </span>
</template>
