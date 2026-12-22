<script lang="ts" setup>
import { toBase64 } from '@cosmjs/encoding';
import { useRows } from './useRows';

const props = defineProps({
  value: { type: Array<Uint8Array> },
});
const { rows, left, more } = useRows(() => props.value);
</script>
<template>
  <div>
    <div v-for="(item, index) of rows" :key="index">
      {{ toBase64(item) }}
    </div>
    <button v-if="left" type="button" class="btn btn-xs btn-ghost mt-1" @click="more">{{ $t('json.show_more', { n: left }) }}</button>
  </div>
</template>
