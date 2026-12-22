import { defineStore } from 'pinia';

const LocalStoreKey = 'currency';

// NEORINTH has no market price, so no price service is contacted.
export const useCoingecko = defineStore('coingecko', {
  state: () => ({ currency: localStorage.getItem(LocalStoreKey) }),
  actions: {
    setSecondaryCurrency(currency: string) {
      if (currency !== 'usd') {
        localStorage.setItem(LocalStoreKey, currency);
        this.currency = currency;
      }
    },
  },
});
