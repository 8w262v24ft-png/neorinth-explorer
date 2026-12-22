<script lang="ts" setup>
import { useRows } from './useRows';

const props = defineProps(['value']);
const { rows, left, more } = useRows(() => props.value);
</script>
<template>
  <div>
    <span>{{ rows }}</span>
    <button v-if="left" type="button" class="btn btn-xs btn-ghost mt-1" @click="more">{{ $t('json.show_more', { n: left }) }}</button>
  </div>
</template>
