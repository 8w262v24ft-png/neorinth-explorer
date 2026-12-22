<script lang="ts" setup>
import DynamicComponent from './DynamicComponent.vue';
import { ref } from 'vue';
const props = defineProps(['value']);
const tab = ref(Object.keys(props.value)[0] || '');

const changeTab = (val: string) => {
  tab.value = val;
};
</script>
<template>
  <div>
    <div class="tabs tabs-border">
      <a
        class="tab text-base-content/60 capitalize"
        v-for="(item, index) of value"
        :value="index"
        :class="{ 'tab-active': tab === String(index) }"
        @click="changeTab(String(index))"
        >{{ index }}</a
      >
    </div>
    <div class="min-h-[25px] mt-4">
      <DynamicComponent :key="tab" :value="value[tab]" />
    </div>
  </div>
</template>
