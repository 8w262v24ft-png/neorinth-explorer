<script lang="ts" setup>
import { Icon } from '@iconify/vue';
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useBlockchain, useDashboard } from '@/stores';

const router = useRouter();
const blockStore = useBlockchain();
const dashboard = useDashboard();
const query = ref('');
const invalid = ref(false);

function confirm() {
  const key = query.value.trim();
  if (!key) return;
  const chain = blockStore.current?.chainName || Object.keys(dashboard.chains)[0] || '';
  const hash = key.replace(/^0x/i, '').toUpperCase();
  let path = '';
  if (/^\d+$/.test(key)) path = `/${chain}/block/${key}`;
  else if (/^[A-F\d]{64}$/.test(hash)) path = `/${chain}/tx/${hash}`;
  else if (/^[a-z\d]+valoper1[a-z\d]{38,58}$/.test(key)) path = `/${chain}/staking/${key}`;
  else if (/^[a-z\d]+1[a-z\d]{38,58}$/.test(key)) path = `/${chain}/account/${key}`;
  invalid.value = !path;
  if (!path) return;
  query.value = '';
  router.push({ path });
}
</script>
<template>
  <form role="search" class="relative" @submit.prevent="confirm">
    <div
      class="flex items-center h-11 rounded-md bg-base-100 border border-base-300 pl-3 focus-within:outline focus-within:outline-2 focus-within:outline-primary"
    >
      <Icon icon="mdi:magnify" class="text-xl text-secondary flex-none" />
      <input
        v-model="query"
        class="flex-1 min-w-0 h-full px-3 bg-transparent outline-hidden text-base text-main text-ellipsis placeholder:text-secondary"
        autocomplete="off"
        spellcheck="false"
        :placeholder="$t('home.search')"
        :aria-label="$t('home.search')"
        @input="invalid = false"
      />
      <button type="submit" class="px-4 h-full font-semibold text-primary">{{ $t('home.submit') }}</button>
    </div>
    <p
      v-if="invalid"
      role="alert"
      class="absolute left-0 top-full mt-1 z-20 px-3 py-2 text-sm bg-base-100 text-error rounded"
    >
      {{ $t('home.invalid') }}
    </p>
  </form>
</template>
