<script lang="ts" setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useBlockchain, useFormatter } from '@/stores';
import {
  PageRequest,
  type Pagination,
} from '@/types';
import { onMounted } from 'vue';
import PaginationBar from '@/components/PaginationBar.vue';
import Loading from '@/components/Loading.vue';
const props = defineProps(['chain']);

const { t } = useI18n();
const format = useFormatter();
const chainStore = useBlockchain();

const list = ref([] as { denom: string; amount: string; base: string; info: string; logo: string | undefined }[]);
const loading = ref(true);

const pageRequest = ref(new PageRequest());
const pageResponse = ref({} as Pagination);

onMounted(() => {
  pageload(1);
});

function pageload(p: number) {
  pageRequest.value.setPage(p);
  loading.value = true;
  chainStore.rpc
    .getBankSupply(pageRequest.value)
    .then((res) => {
      // Anyone can create a token called NEORINTH. Name and logo are only shown for the tokens configured here.
      list.value = res.supply.map((coin) => {
        const asset = chainStore.current?.assets?.find((a) => a.base === coin.denom);
        return {
          denom: asset?.symbol || coin.denom,
          amount: asset ? format.formatTokenAmount(coin) : coin.amount,
          base: coin.denom,
          info: asset ? asset.name || asset.symbol : t('supply.foreign'),
          logo: asset?.logo_URIs?.svg || asset?.logo_URIs?.png,
        };
      });
      pageResponse.value = res.pagination;
    })
    .finally(() => (loading.value = false));
}
</script>
<template>
  <div class="overflow-auto bg-base-100 rounded">
    <table class="table table-sm">
      <thead class="bg-base-200">
        <tr>
          <td></td>
          <td>{{ $t('ui.token') }}</td>
          <td>{{ $t('account.amount') }}</td>
          <td>{{ $t('ui.info') }}</td>
          <td>{{ $t('ui.base') }}</td>
        </tr>
      </thead>
      <tbody v-if="!loading">
        <tr v-for="item in list" class="row-hover">
          <td>
            <img v-if="item.logo" :src="item.logo" alt="" class="w-7 h-7 max-w-none" />
          </td>
          <td>{{ item.denom }}</td>
          <td>{{ item.amount }}</td>
          <td>{{ item.info }}</td>
          <td>{{ item.base }}</td>
        </tr>
      </tbody>
    </table>
    <Loading v-if="loading" :bordered="false" />
    <PaginationBar
      v-else
      :limit="pageRequest.limit"
      :total="pageResponse.total"
      :callback="pageload"
    />
  </div>
</template>

<route>
    {
      meta: {
        i18n: 'supply',
        order: 17
      }
    }
  </route>
