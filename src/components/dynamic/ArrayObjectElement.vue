<script lang="ts" setup>
import { computed } from '@vue/reactivity';
import DynamicComponent from './DynamicComponent.vue';
import { useRows } from './useRows';

const props = defineProps({
  value: { type: null as any },
  thead: {
    type: Boolean,
    default: true,
  },
});

const { rows, left, more } = useRows(() => props.value);
const header = computed(() => {
  if (props.value && props.value.length > 0) {
    return Object.keys(props.value[0] || {});
  }
  return [];
});
</script>
<template>
  <div class="overflow-auto max-h-96">
    <table class="table table-xs table-pin-rows w-full">
      <thead v-if="thead">
        <tr>
          <th v-for="(item, index) in header" :key="index" class="text-left capitalize">
            {{ item.replace(/_/g, ' ') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(item, index) in rows" :key="index">
          <td v-for="(el, key) in header" :key="key">
            <DynamicComponent :value="item?.[el]" />
          </td>
        </tr>
      </tbody>
    </table>
    <button v-if="left" type="button" class="btn btn-xs btn-ghost mt-1" @click="more">{{ $t('json.show_more', { n: left }) }}</button>
  </div>
</template>
