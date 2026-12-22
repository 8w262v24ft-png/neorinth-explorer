<script lang="ts" setup>
import { toBase64, toHex } from '@cosmjs/encoding';
import { Icon } from '@iconify/vue';
import { computed, ref } from 'vue';

const props = defineProps(['value']);
const format = ref('base64');
const text = computed(() => {
  return format.value === 'hex' ? toHex(props.value) : toBase64(props.value);
});
function change() {
  format.value = format.value === 'hex' ? 'base64' : 'hex';
}
</script>
<template>
  <span>{{ text }} <Icon icon="mdi-cached" class="inline cursor-pointer" @click="change()" /></span>
</template>
