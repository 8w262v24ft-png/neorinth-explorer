// Builds, signs and sends transactions. Works without DOM or stores, so it can be tested on its own.
import { keccak256, sha256 } from '@cosmjs/crypto';
import { fromBase64, fromBech32, fromHex, toAscii, toBase64, toBech32, toHex } from '@cosmjs/encoding';
import { Registry, makeAuthInfoBytes, makeSignDoc, type GeneratedType } from '@cosmjs/proto-signing';
import { MsgSend } from 'cosmjs-types/cosmos/bank/v1beta1/tx';
import {
  MsgWithdrawDelegatorReward,
  MsgWithdrawValidatorCommission,
} from 'cosmjs-types/cosmos/distribution/v1beta1/tx';
import { MsgDeposit, MsgVote } from 'cosmjs-types/cosmos/gov/v1/tx';
import { MsgBeginRedelegate, MsgDelegate, MsgUndelegate } from 'cosmjs-types/cosmos/staking/v1beta1/tx';
import { TxRaw } from 'cosmjs-types/cosmos/tx/v1beta1/tx';

export interface Coin {
  denom: string;
  amount: string;
}
export interface Msg {
  typeUrl: string;
  value: any;
}
export interface Tx {
  signer: string;
  messages: Msg[];
  fee: { gas: string; amount: Coin[] };
  memo: string;
  chainId: string;
  accountNumber: bigint;
  sequence: number;
}

const PUBKEY = '/cosmos.evm.crypto.v1.ethsecp256k1.PubKey';

// typeUrl -> encoder and the name used in the readable (amino) form that MetaMask shows
const MESSAGES: Record<string, [GeneratedType, string]> = {
  '/cosmos.bank.v1beta1.MsgSend': [MsgSend, 'cosmos-sdk/MsgSend'],
  '/cosmos.staking.v1beta1.MsgDelegate': [MsgDelegate, 'cosmos-sdk/MsgDelegate'],
  '/cosmos.staking.v1beta1.MsgUndelegate': [MsgUndelegate, 'cosmos-sdk/MsgUndelegate'],
  '/cosmos.staking.v1beta1.MsgBeginRedelegate': [MsgBeginRedelegate, 'cosmos-sdk/MsgBeginRedelegate'],
  '/cosmos.distribution.v1beta1.MsgWithdrawDelegatorReward': [
    MsgWithdrawDelegatorReward,
    'cosmos-sdk/MsgWithdrawDelegationReward',
  ],
  '/cosmos.distribution.v1beta1.MsgWithdrawValidatorCommission': [
    MsgWithdrawValidatorCommission,
    'cosmos-sdk/MsgWithdrawValCommission',
  ],
  '/cosmos.gov.v1.MsgVote': [MsgVote, 'cosmos-sdk/v1/MsgVote'],
  '/cosmos.gov.v1.MsgDeposit': [MsgDeposit, 'cosmos-sdk/v1/MsgDeposit'],
};
const registry = new Registry(Object.entries(MESSAGES).map(([url, [type]]) => [url, type]));

export const toEth = (address: string) => `0x${toHex(fromBech32(address).data)}`;
export const fromEth = (address: string, prefix: string) => toBech32(prefix, fromHex(address.toLowerCase().slice(2)));

/** EIP-55: upper and lower case of a 0x address are a checksum. Addresses in one case only carry none. */
export function checksumOk(address: string): boolean {
  const hex = address.slice(2);
  const lower = hex.toLowerCase();
  if (hex === lower || hex === hex.toUpperCase()) return true;
  const hash = toHex(keccak256(toAscii(lower)));
  return [...lower].every((c, i) => hex[i] === (parseInt(hash[i]!, 16) >= 8 ? c.toUpperCase() : c));
}

/** Recipient as neorinth1… or 0x…; returns the neorinth1… form or undefined if it is not a valid address. */
export function readAddress(input: string, prefix: string): string | undefined {
  const v = input.trim();
  if (/^0x[0-9a-fA-F]{40}$/.test(v)) return checksumOk(v) ? fromEth(v, prefix) : undefined;
  try {
    const a = fromBech32(v);
    return a.prefix === prefix && [20, 32].includes(a.data.length) ? toBech32(prefix, a.data) : undefined;
  } catch {
    return undefined;
  }
}

/** "1.5" -> "1500000000000000000" without rounding errors. Undefined if it is not a positive number. */
export function toBase(input: string | number, exponent: number): string | undefined {
  const m = /^(\d*)(?:[.,](\d*))?$/.exec(String(input).trim());
  if (!m || !(m[1] || m[2]) || (m[2] || '').length > exponent) return undefined;
  const n = BigInt((m[1] || '0') + (m[2] || '').padEnd(exponent, '0'));
  return n > 0n ? n.toString() : undefined;
}
export function fromBase(amount: string, exponent: number): string {
  const s = amount.split('.')[0]!.padStart(exponent + 1, '0');
  const cut = s.length - exponent;
  return s.slice(0, cut) + (exponent ? `.${s.slice(cut)}`.replace(/\.?0+$/, '') : '');
}

const authInfo = (tx: Tx, typeUrl: string, value: Uint8Array) =>
  makeAuthInfoBytes(
    [{ pubkey: { typeUrl, value }, sequence: tx.sequence }],
    tx.fee.amount,
    Number(tx.fee.gas),
    undefined,
    undefined
  );
const pubkeyBytes = (key: Uint8Array) => Uint8Array.from([0x0a, key.length, ...key]);
const bodyBytes = (tx: Tx) =>
  registry.encode({ typeUrl: '/cosmos.tx.v1beta1.TxBody', value: { messages: tx.messages, memo: tx.memo } });

// ---- MetaMask: the transaction as readable EIP-712 data, exactly as the chain rebuilds it ----

/** Protobuf value -> amino JSON: snake_case, big numbers as text, empty fields left out. */
function amino(v: any): any {
  if (typeof v === 'bigint') return v.toString();
  if (Array.isArray(v)) return v.map(amino);
  if (v === null || typeof v !== 'object') return v;
  const out: Record<string, any> = {};
  for (const [k, x] of Object.entries(v))
    if (x !== undefined && x !== '') out[k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)] = amino(x);
  return out;
}

type Field = { name: string; type: string };
const field = (name: string, type = 'string'): Field => ({ name, type });

/** Same rules as ethereum/eip712/types.go of Cosmos EVM. Order and names matter for the signature. */
function addTypes(types: Record<string, Field[]>, name: string, root: string, value: Record<string, any>): string {
  const fields = Object.keys(value)
    .sort()
    .reverse()
    .map((key) => {
      const list = Array.isArray(value[key]);
      const v = list ? value[key][0] : value[key];
      if (list && v === undefined) return field(key, 'string[]');
      const sub = `${name === root ? 'Type' : name}${key
        .split('_')
        .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
        .join('')}`;
      const type =
        typeof v === 'boolean'
          ? 'bool'
          : typeof v === 'number'
            ? 'int64'
            : typeof v === 'string'
              ? 'string'
              : addTypes(types, sub, root, v);
      return field(key, list ? `${type}[]` : type);
    });
  for (let i = 0; ; i++) {
    const id = `${name}${i}`;
    if (!types[id]) types[id] = fields;
    if (JSON.stringify(types[id]) === JSON.stringify(fields)) return id;
  }
}

export function typedData(tx: Tx, evmChainId: number) {
  const types: Record<string, Field[]> = {
    EIP712Domain: [
      field('name'),
      field('version'),
      field('chainId', 'uint256'),
      field('verifyingContract'),
      field('salt'),
    ],
    Tx: [field('account_number'), field('chain_id'), field('fee', 'Fee'), field('memo'), field('sequence')],
    Fee: [field('amount', 'Coin[]'), field('gas')],
    Coin: [field('denom'), field('amount')],
  };
  const message: Record<string, any> = {
    account_number: String(tx.accountNumber),
    chain_id: tx.chainId,
    fee: tx.fee,
    memo: tx.memo,
    sequence: String(tx.sequence),
  };
  tx.messages.forEach((m, i) => {
    const type = MESSAGES[m.typeUrl]![1];
    const msg = { type, value: amino(m.value) };
    const root = `Type${type.split('/').pop()}`;
    message[`msg${i}`] = msg;
    types.Tx!.push(field(`msg${i}`, addTypes(types, root, root, msg)));
  });
  return {
    types,
    primaryType: 'Tx',
    domain: { name: 'Cosmos Web3', version: '1.0.0', chainId: evmChainId, verifyingContract: 'cosmos', salt: '0' },
    message,
  };
}

// ---- Signing. "pubkey" is the compressed key of the signer. ----

export async function signWithKeplr(tx: Tx, signer: any): Promise<Uint8Array> {
  const own = toEth(tx.signer);
  const account = (await signer.getAccounts()).find((a: any) => toEth(a.address) === own);
  if (!account) throw new Error('wrong_account');
  const doc = makeSignDoc(bodyBytes(tx), authInfo(tx, PUBKEY, pubkeyBytes(account.pubkey)), tx.chainId, tx.accountNumber);
  const { signed, signature } = await signer.signDirect(tx.signer, doc);
  return TxRaw.encode(
    TxRaw.fromPartial({
      bodyBytes: signed.bodyBytes,
      authInfoBytes: signed.authInfoBytes,
      signatures: [fromBase64(signature.signature)],
    })
  ).finish();
}

export async function signWithMetamask(tx: Tx, evmChainId: number, pubkey: Uint8Array, ethereum: any) {
  const signature: string = await ethereum.request({
    method: 'eth_signTypedData_v4',
    params: [toEth(tx.signer), JSON.stringify(typedData(tx, evmChainId))],
  });
  return TxRaw.encode(
    TxRaw.fromPartial({
      bodyBytes: bodyBytes(tx),
      authInfoBytes: authInfo(tx, PUBKEY, pubkeyBytes(pubkey)),
      signatures: [fromHex(signature.replace('0x', ''))],
    })
  ).finish();
}

// ---- Chain ----

class ChainError extends Error {
  refused: boolean;
  constructor(message: string, refused: boolean) {
    super(message);
    this.refused = refused;
  }
}
export const hashTx = (bytes: Uint8Array) => toHex(sha256(bytes)).toUpperCase();

async function post(url: string, data: any) {
  const res = await fetch(url, { method: 'POST', body: JSON.stringify(data) });
  const json = await res.json();
  // 4 and 14: a proxy or timeout answered, not the transaction check. 19: the node already has this transaction.
  if (json.code) throw new ChainError(json.message, ![4, 14].includes(json.code));
  if (json.tx_response?.code) throw new ChainError(json.tx_response.raw_log, json.tx_response.code !== 19);
  return json;
}

// The chain only needs the type of the key here, not the real one
export async function simulate(endpoint: string, tx: Tx): Promise<number> {
  const raw = TxRaw.fromPartial({
    bodyBytes: bodyBytes(tx),
    authInfoBytes: authInfo(tx, PUBKEY, pubkeyBytes(Uint8Array.from({ length: 33 }, (_, i) => (i ? 1 : 2)))),
    signatures: [new Uint8Array()],
  });
  const res = await post(`${endpoint}/cosmos/tx/v1beta1/simulate`, { tx_bytes: toBase64(TxRaw.encode(raw).finish()) });
  return Number(res.gas_info.gas_used);
}

/** Throws only if the chain refused the transaction. If the answer got lost it may be on its way: look for the hash, never send again. */
export async function broadcast(endpoint: string, bytes: Uint8Array): Promise<string> {
  try {
    await post(`${endpoint}/cosmos/tx/v1beta1/txs`, { tx_bytes: toBase64(bytes), mode: 'BROADCAST_MODE_SYNC' });
  } catch (e) {
    if (e instanceof ChainError && e.refused) throw e;
  }
  return hashTx(bytes);
}

/** Price per gas: what the chain asks now plus a reserve, as the base fee can rise until the next block. */
export async function gasPrice(endpoint: string, low: bigint): Promise<bigint> {
  try {
    const { base_fee } = await (await fetch(`${endpoint}/cosmos/evm/feemarket/v1/base_fee`)).json();
    const base = BigInt(String(base_fee).split('.')[0]!);
    return ((base > low ? base : low) * 5n) / 4n;
  } catch {
    return low;
  }
}

// Vesting accounts wrap the base account, so look for the field at any depth.
function find(obj: any, name: string): any {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return undefined;
  if (name in obj) return obj[name];
  for (const v of Object.values(obj)) {
    const hit = find(v, name);
    if (hit !== undefined) return hit;
  }
  return undefined;
}

export async function getAccount(endpoint: string, address: string) {
  const res = await fetch(`${endpoint}/cosmos/auth/v1beta1/accounts/${address}`);
  if (res.status === 404) throw new Error('no_account');
  const { account } = await res.json();
  const number = find(account, 'account_number');
  if (number === undefined) throw new Error('no_account');
  return { accountNumber: BigInt(number), sequence: Number(find(account, 'sequence') || 0) };
}
