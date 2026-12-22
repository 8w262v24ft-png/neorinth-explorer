import { defineStore } from 'pinia';

import { useBlockchain } from '@/stores';
import type { IBCData } from '@chain-registry/types/ibc_data.schema';
import router from '@/router';

export const useIBCModule = defineStore('module-ibc', {
  state: () => {
    return {
      info: [] as IBCData[],
      connectionId: '' as string,
      registryConf: {} as IBCData,
    };
  },
  getters: {
    chain() {
      return useBlockchain();
    },
    chainName(): string {
      return this.chain.chainName;
    },
    isFirstChain(): boolean {
      return (
        this.registryConf.chain_1.chain_name === this.chain.current?.prettyName ||
        this.registryConf.chain_1.chain_name === this.chain.chainName
      );
    },
    sourceField(): string {
      return this.isFirstChain ? 'chain_1' : 'chain_2';
    },
    destField(): string {
      return this.isFirstChain ? 'chain_2' : 'chain_1';
    },
    registryChannels(): any {
      return this.registryConf.channels;
    },
  },
  actions: {
    fetchConnection(index: number) {
      this.registryConf = this.info[index];
      const connId = this.isFirstChain
        ? this.registryConf.chain_1.connection_id
        : this.registryConf.chain_2.connection_id;
      this.showConnection(connId);
    },
    showConnection(connId?: string | number) {
      if (!connId) {
        this.registryConf = {} as any;
      }
      const path = `/${this.chain.chainName}/ibc/connection/${connId || `connection-${this.connectionId || 0}`}`;
      router.push(path);
    },
  },
});
