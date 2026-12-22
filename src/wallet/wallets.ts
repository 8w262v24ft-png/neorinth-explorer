import { fromBase64, fromHex, toBase64, toHex, toUtf8 } from '@cosmjs/encoding';
import { ExtendedSecp256k1Signature, Secp256k1, keccak256 } from '@cosmjs/crypto';
import { addToKeplr } from '@/libs/keplr';
import type { ChainConfig } from '@/types/chaindata';
import { fromEth, signWithKeplr, signWithMetamask, toEth, type Tx } from './tx';

export type WalletName = 'Keplr' | 'Metamask';

// Fixed here on purpose: the server must not decide for which chain a transaction is signed
export const CHAIN_ID = 'neorinth-1';
const EVM_CHAIN_ID = 120890;
const EVM_NETWORK = {
  chainId: `0x${EVM_CHAIN_ID.toString(16)}`,
  chainName: 'Neorinth',
  rpcUrls: ['https://evm.neorinth.io'],
  // MetaMask allows at most 6 characters
  nativeCurrency: { name: 'Neorinth', symbol: 'NEORIN', decimals: 18 },
};
const KEYS = 'metamask-connected';
const w = window as any;

/** Errors carry a key from the "connect" texts, anything else is shown as it comes. */
const fail = (key: string) => new Error(key);

async function connectKeplr(chain: ChainConfig, chainId: string): Promise<string> {
  if (!w.keplr || !w.getOfflineSigner) throw fail('no_keplr');
  try {
    await w.keplr.enable(chainId);
  } catch (e: any) {
    if (!/chain info/i.test(e?.message || e)) throw e;
    await addToKeplr(chain);
  }
  const [account] = await w.getOfflineSigner(chainId).getAccounts();
  if (!account) throw fail('wrong_account');
  return account.address;
}

/** The chain needs the public key. MetaMask does not give it away, but it can be read from a signature. */
async function connectMetamask(prefix: string): Promise<string> {
  if (!w.ethereum?.request) throw fail('no_metamask');
  try {
    // Lets the user pick the account, otherwise MetaMask always returns the first one
    await w.ethereum.request({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] });
  } catch (e: any) {
    if (e.code === 4001) throw fail('rejected');
  }
  const [account] = await w.ethereum.request({ method: 'eth_requestAccounts' });
  if (!account) throw fail('wrong_account');
  const text = 'Verify Public Key';
  const sig = fromHex((await w.ethereum.request({ method: 'personal_sign', params: [text, account, ''] })).slice(2));
  const hash = keccak256(toUtf8(`\x19Ethereum Signed Message:\n${text.length}${text}`));
  const v = sig[64]! >= 27 ? sig[64]! - 27 : sig[64]!;
  const key = Secp256k1.recoverPubkey(
    ExtendedSecp256k1Signature.fromFixedLength(Uint8Array.from([...sig.slice(0, 64), v])),
    hash
  );
  const full = Secp256k1.uncompressPubkey(key);
  if (toHex(keccak256(full.slice(1)).slice(-20)) !== account.slice(2).toLowerCase()) throw fail('wrong_account');
  const address = fromEth(account, prefix);
  localStorage.setItem(KEYS, JSON.stringify([{ address, pubkey: toBase64(Secp256k1.compressPubkey(key)) }]));
  return address;
}

async function useNeorinthNetwork() {
  const ask = (method: string, params?: any[]) => w.ethereum.request({ method, params });
  const active = async () => Number(await ask('eth_chainId')) === EVM_CHAIN_ID;
  const switchTo = () => ask('wallet_switchEthereumChain', [{ chainId: EVM_NETWORK.chainId }]);
  if (await active()) return;
  try {
    await switchTo();
  } catch (e: any) {
    if (e.code === 4001) throw e;
    await ask('wallet_addEthereumChain', [EVM_NETWORK]);
    if (!(await active())) await switchTo();
  }
  if (!(await active())) throw fail('wrong_network');
}

export function connect(name: WalletName, chain: ChainConfig, chainId: string): Promise<string> {
  return name === 'Keplr' ? connectKeplr(chain, chainId) : connectMetamask(chain.bech32Prefix);
}

export async function sign(name: string, tx: Tx): Promise<Uint8Array> {
  if (name === 'Keplr') {
    if (!w.keplr || !w.getOfflineSigner) throw fail('no_keplr');
    await w.keplr.enable(tx.chainId);
    return signWithKeplr(tx, w.getOfflineSigner(tx.chainId));
  }
  if (name !== 'Metamask') throw fail('reconnect');
  if (!w.ethereum?.request) throw fail('no_metamask');
  const own = toEth(tx.signer);
  const saved = JSON.parse(localStorage.getItem(KEYS) || '[]').find((a: any) => toEth(a.address) === own);
  if (!saved) throw fail('reconnect');
  await useNeorinthNetwork();
  return signWithMetamask(tx, EVM_CHAIN_ID, fromBase64(saved.pubkey), w.ethereum);
}

/** Readable text for an error from a wallet, the chain or this module. */
export function errorText(e: any, t: (key: string) => string): string {
  const text = String(e?.message || e);
  if (e?.code === 4001 || /reject|denied/i.test(text)) return t('connect.rejected');
  const own = ['no_keplr', 'no_metamask', 'rejected', 'wrong_account', 'wrong_network', 'reconnect', 'no_account'];
  return own.includes(text) ? t(`connect.${text}`) : text;
}
