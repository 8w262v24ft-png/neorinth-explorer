<script lang="ts" setup>
import { useBlockchain } from '@/stores';
import { PageRequest, type Connection, type Pagination } from '@/types';
import { onMounted } from 'vue';
import { ref } from 'vue';

import { useIBCModule } from './connStore';

const props = defineProps(['chain']);
const chainStore = useBlockchain();
const ibcStore = useIBCModule();
const list = ref([] as Connection[]);
const pageRequest = ref(new PageRequest());
const pageResponse = ref({} as Pagination);

onMounted(() => {
  pageload(1);
});

function pageload(p: number) {
  pageRequest.value.setPage(p);
  chainStore.rpc.getIBCConnections(pageRequest.value).then((x) => {
    list.value = x.connections;
    pageResponse.value = x.pagination;
    if (x.pagination.total && Number(x.pagination.total) > 0) {
      ibcStore.showConnection(list.value[0].id);
    }
  });
}
</script>
<template>
  <div>
    <div class="bg-base-100 px-4 pt-3 pb-4 rounded shadow">
      <div class="flex flex-wrap gap-4 items-center">
        <h2 class="card-title py-4">{{ $t('ibc.title') }}</h2>
      </div>
      <div>
        <div class="flex flex-wrap gap-1 p-4">
          <div class="join border border-primary">
            <button class="join-item px-2">
              {{ $t('ibc.connection_id') }}:
            </button>
            <input
              v-model="ibcStore.connectionId"
              type="number"
              class="input input-bordered w-40 join-item"
              min="0"
              :max="pageResponse.total || 0"
              :placeholder="`0~${pageResponse.total}`"
            />
            <button
              class="join-item btn btn-primary"
              @click="ibcStore.showConnection()"
            >
              {{ $t('ibc.btn_apply') }}
            </button>
          </div>
        </div>
      </div>
      <div class="overflow-auto mt-5">
        <router-view :key="$route.fullPath"></router-view>
      </div>
    </div>
  </div>
</template>
