import { useDashboard } from '@/stores';
import type { Coin } from '@/types';
import { readAddress } from '@/wallet/tx';
import { decryptWallet } from '@/utils/crypto';

export interface AccountEntry {
  chainName: string;
  logo: string;
  address: string;
  coinType: string;
  endpoint?: string;
  compatiable?: boolean;
}

export interface LocalKey {
  cosmosAddress: string;
  hdPath: string;
}

export function scanLocalKeys() {
  const connected = [] as LocalKey[];
  const storages = [localStorage, sessionStorage];
  storages.forEach((storage) => {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith('m/44')) {
        const raw = storage.getItem(key) || '';
        let wallet: LocalKey;
        try {
          wallet = JSON.parse(raw);
        } catch {
          try {
            wallet = JSON.parse(decryptWallet(raw));
            storage.setItem(key, JSON.stringify(wallet));
          } catch {
            continue;
          }
        }
        if (wallet && !connected.find((w) => w.cosmosAddress === wallet.cosmosAddress)) {
          connected.push(wallet);
        }
      }
    }
  });
  return connected;
}

export function scanCompatibleAccounts(keys: LocalKey[]) {
  const dashboard = useDashboard();
  const available = [] as AccountEntry[];
  keys.forEach((wallet) => {
    Object.values(dashboard.chains).forEach((chain) => {
      const address = readAddress(wallet.cosmosAddress, chain.bech32Prefix);
      if (!address) return; // still typing, or not an address
      available.push({
        chainName: chain.chainName,
        logo: chain.logo,
        address,
        coinType: chain.coinType,
        compatiable: wallet.hdPath.split('/')[2]?.replace("'", '') === String(chain.coinType),
        endpoint: chain.endpoints.rest?.at(0)?.address,
      });
    });
  });
  return available;
}
