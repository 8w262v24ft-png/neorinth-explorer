import { defineStore } from 'pinia';
import { useWalletStore } from './useWalletStore';
import { useBlockchain } from './useBlockchain';
import router from '@/router';

let callback: (() => void) | undefined;

export const useTxDialog = defineStore('txDialogStore', {
  state: () => ({
    opened: false,
    sender: '',
    type: 'send',
    endpoint: '',
    params: {} as Record<string, any>,
  }),
  actions: {
    open(type: string, params: Record<string, any>, onConfirmed?: () => void) {
      this.type = type;
      this.sender = useWalletStore().currentAddress;
      this.endpoint = useBlockchain().endpoint?.address || '';
      this.params = params;
      callback = onConfirmed;
      this.opened = true;
    },
    close() {
      this.opened = false;
    },
    view(hash: string) {
      this.close();
      router.push({ path: `/${useBlockchain().chainName}/tx/${hash}` });
    },
    confirmed() {
      callback?.();
    },
  },
});
