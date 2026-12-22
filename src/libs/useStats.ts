import { computed, onUnmounted, ref, shallowRef, watch, type Ref } from 'vue';
import { useBlockchain } from '@/stores';
import { loadStats, RANGES, type Stats } from '@/libs/stats';

const REFRESH = 60e3;

/** The token shown to people: symbol, base denom and decimals. */
export function useToken() {
  const store = useBlockchain();
  return computed(() => {
    const asset = store.current?.assets?.[0];
    return {
      symbol: asset?.symbol || '',
      denom: asset?.base || '',
      decimals: Math.max(0, ...(asset?.denom_units || []).map((u) => Number(u.exponent))),
    };
  });
}

/** Loads the statistics for a range, again when it changes and once a minute. */
export function useStats(range: Ref<string>) {
  const store = useBlockchain();
  const token = useToken();
  const stats = shallowRef<Stats>();
  const loading = ref(true);
  const failed = ref(false);
  const rpc = computed(() => store.current?.endpoints?.rpc?.[0]?.address || '');
  const rest = computed(() => store.endpoint?.address || '');

  let request = 0;
  async function load(quiet = false) {
    if (!rpc.value || !rest.value) return;
    const id = ++request;
    if (!quiet) loading.value = true;
    try {
      const ms = RANGES.find((r) => r.id === range.value)?.ms ?? Infinity;
      const next = await loadStats({ rpc: rpc.value, rest: rest.value }, token.value, ms);
      if (id !== request) return;
      stats.value = next;
      failed.value = false;
    } catch (e) {
      console.error(e);
      if (id === request) failed.value = !quiet;
    }
    if (id === request) loading.value = false;
  }
  watch([rpc, rest, range], () => load(), { immediate: true });
  const timer = setInterval(() => !loading.value && !document.hidden && load(true), REFRESH);
  onUnmounted(() => {
    clearInterval(timer);
    request += 1;
  });
  return { stats, loading, failed, token };
}
