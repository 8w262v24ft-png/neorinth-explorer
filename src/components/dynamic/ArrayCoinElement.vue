<script lang="ts" setup>
import { useFormatter } from '@/stores';
import type { Coin } from '@/types';
import { useRows } from './useRows';

const props = defineProps({
  value: { type: Array<Coin> },
});

const format = useFormatter();
const { rows, left, more } = useRows(() => props.value);
</script>
<template>
  <div>
    {{ format.formatTokens(rows, true, '0,0.[000000]') }}
    <button v-if="left" type="button" class="btn btn-xs btn-ghost mt-1" @click="more">{{ $t('json.show_more', { n: left }) }}</button>
  </div>
</template>
<script lang="ts">
export default {
  name: 'ArrayCoinElement',
};
</script>
