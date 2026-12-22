import type { ChainConfig, DenomUnit } from '@/types/chaindata';
import { CosmosRestClient } from '@/libs/client';
import i18n from '@/plugins/i18n';

/** Angaben, mit denen Keplr die Chain kennenlernt */
export async function keplrChainInfo(chain: ChainConfig) {
  const rest = chain.endpoints?.rest?.at(0)?.address;
  if (!rest) throw new Error('Endpoint does not set');
  const latest = await CosmosRestClient.newDefault(rest).getBaseBlockLatest();
  const asset = chain.assets[0];
  const prefix = chain.bech32Prefix;
  const currency = {
    coinDenom: asset.symbol,
    coinMinimalDenom: asset.base,
    coinDecimals: asset.denom_units.find((x: DenomUnit) => x.denom === asset.symbol.toLowerCase())?.exponent || 6,
  };
  return {
    chainId: latest.block.header.chain_id,
    chainName: chain.prettyName || chain.chainName,
    rpc: chain.endpoints?.rpc?.at(0)?.address,
    rest,
    bip44: { coinType: Number(chain.coinType) },
    bech32Config: {
      bech32PrefixAccAddr: prefix,
      bech32PrefixAccPub: `${prefix}pub`,
      bech32PrefixValAddr: `${prefix}valoper`,
      bech32PrefixValPub: `${prefix}valoperpub`,
      bech32PrefixConsAddr: `${prefix}valcons`,
      bech32PrefixConsPub: `${prefix}valconspub`,
    },
    currencies: [currency],
    feeCurrencies: [{ ...currency, gasPriceStep: chain.keplrPriceStep || { low: 0.01, average: 0.025, high: 0.03 } }],
    stakeCurrency: currency,
    features: chain.keplrFeatures || [],
  };
}

/** Trägt die Chain in Keplr ein, falls sie dort fehlt, und verbindet. Fehler kommen in lesbarer Form zurück. */
export async function addToKeplr(chain: ChainConfig) {
  const { t } = i18n.global as any;
  const keplr = (window as any).keplr;
  if (!keplr) throw new Error(t('wallet_setup.no_keplr'));
  const info = await keplrChainInfo(chain);
  try {
    await keplr.experimentalSuggestChain(info);
    await keplr.enable(info.chainId);
  } catch (e: any) {
    if (/reject/i.test(e?.message || '')) throw new Error(t('wallet_setup.rejected'));
    // Die Handy-App von Keplr nimmt nicht jede fremde Chain an
    if (/android|iphone|ipad|mobile/i.test(navigator.userAgent)) {
      console.warn(e);
      throw new Error(t('wallet_setup.keplr_app'));
    }
    throw e;
  }
}
