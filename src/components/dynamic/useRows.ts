import { computed, ref, watch } from 'vue';

const STEP = 100;

/** Long lists from the chain are shown in steps, otherwise one huge transaction freezes the page. */
export function useRows(list: () => any[] | undefined) {
  const limit = ref(STEP);
  watch(list, () => (limit.value = STEP));
  const rows = computed(() => (list() || []).slice(0, limit.value));
  const left = computed(() => Math.max(0, (list()?.length || 0) - limit.value));
  const more = () => (limit.value += STEP);
  return { rows, left, more };
}
