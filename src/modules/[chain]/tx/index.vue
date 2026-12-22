<script lang="ts" setup>
import { ref } from 'vue';
import { useBlockchain } from '@/stores';
import TxList from '@/components/TxList.vue';
import { useRouter } from 'vue-router';
import { onMounted } from 'vue';
const props = defineProps(['chain']);
const vueRouters = useRouter();
const tab = ref('recent');

const chainStore = useBlockchain();

const hashReg = /^[A-Z\d]{64}$/;
const hash = ref('');
const current = chainStore?.current?.chainName || '';
onMounted(() => {
  tab.value = String(vueRouters.currentRoute.value.query.tab || 'recent');
});
function search() {
  if (hashReg.test(hash.value)) {
    vueRouters.push({ path: `/${current}/tx/${hash.value}` });
  }
}
</script>
<template>
  <div>
    <div class="tabs tabs-boxed bg-transparent mb-4">
      <a class="tab text-gray-400 uppercase" :class="{ 'tab-active': tab === 'recent' }" @click="tab = 'recent'">{{
        $t('block.recent')
      }}</a>
      <a class="tab text-gray-400 uppercase" :class="{ 'tab-active': tab === 'search' }" @click="tab = 'search'"
        >Search</a
      >
    </div>

    <div v-if="tab === 'recent'" class="bg-base-100 rounded px-4 py-1">
      <TxList :chain="chain" :limit="20" paginate />
    </div>

    <div v-show="tab === 'search'" class="bg-base-100 rounded overflow-x-auto">
      <div class="p-4">
        <div class="form-control">
          <input
            v-model="hash"
            type="text"
            class="input input-bordered"
            placeholder="Search by Tx Hash"
            @blur="search"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<route>
    {
      meta: {
        i18n: 'tx',
        order: 5
      }
    }
  </route>
