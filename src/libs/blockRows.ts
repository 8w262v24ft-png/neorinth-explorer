import { get } from '@/libs/http';

/** What a block consumed and paid out, taken from CometBFT's /block_results. */
export interface BlockResult {
  gasUsed: number;
  minted: bigint;
  fees: bigint;
  baseFee?: number;
  inflation?: number;
  bondedRatio?: number;
  supply?: number; // in base units
}
export interface BlockRow {
  height: number;
  time: string;
  size: number;
  txs: number;
  proposer: string; // consensus address, upper case hex
  result?: BlockResult | null; // undefined: still loading, null: not available
}

const METAS_PER_CALL = 20; // upper limit of /blockchain
const PARALLEL = 6;

export async function rpc(base: string, path: string) {
  const res = await get(`${base.replace(/\/$/, '')}${path}`);
  if (!res?.result) throw new Error(res?.error?.data || res?.error?.message || 'unexpected RPC response');
  return res.result;
}

/** Leading integer of a coin such as "2000aneorinth", ignoring other denoms. */
export function amountOf(coins: string | undefined, denom: string): bigint {
  for (const coin of String(coins || '').split(',')) {
    const m = coin.match(/^(\d+)(?:\.\d+)?(.*)$/);
    if (m && (!m[2] || m[2] === denom)) return BigInt(m[1]);
  }
  return BigInt(0);
}

export async function fetchRows(base: string, low: number, high: number): Promise<BlockRow[]> {
  const calls = [];
  for (let top = high; top >= low; top -= METAS_PER_CALL) {
    calls.push(rpc(base, `/blockchain?minHeight=${Math.max(low, top - METAS_PER_CALL + 1)}&maxHeight=${top}`));
  }
  return (await Promise.all(calls))
    .flatMap((r) => r.block_metas as any[])
    .map((m) => ({
      height: Number(m.header.height),
      time: m.header.time,
      size: Number(m.block_size),
      txs: Number(m.num_txs),
      proposer: m.header.proposer_address,
    }))
    .sort((a, b) => b.height - a.height);
}

// blocks never change, so a result has to be fetched only once
const results = new Map<string, BlockResult>();

export async function fetchResult(base: string, height: number, denom: string): Promise<BlockResult> {
  const key = `${base}#${height}`;
  const known = results.get(key);
  if (known) return known;
  const r = await rpc(base, `/block_results?height=${height}`);
  const txs: any[] = r.txs_results || [];
  const events: any[] = r.finalize_block_events || [];
  const attr = (list: any[], type: string, name: string): string | undefined =>
    list
      .filter((e) => e.type === type)
      .flatMap((e) => e.attributes)
      .find((a) => a.key === name)?.value;
  const baseFee = attr(events, 'fee_market', 'base_fee');
  const mint = (name: string) => {
    const v = attr(events, 'mint', name);
    return v === undefined ? undefined : Number(v);
  };
  const inflation = mint('inflation');
  const provisions = mint('annual_provisions');
  const result = {
    gasUsed: txs.reduce((sum, t) => sum + Number(t.gas_used || 0), 0),
    minted: amountOf(attr(events, 'mint', 'amount'), denom),
    fees: txs.reduce((sum, t) => sum + amountOf(attr(t.events || [], 'tx', 'fee'), denom), BigInt(0)),
    baseFee: baseFee === undefined ? undefined : Number(baseFee),
    inflation,
    bondedRatio: mint('bonded_ratio'),
    // x/mint defines annual provisions as inflation * supply
    supply: inflation && provisions ? provisions / inflation : undefined,
  };
  results.set(key, result);
  return result;
}

/** Fills in `result` for every row that has none yet, a few requests at a time. */
export async function fillResults(base: string, rows: BlockRow[], denom: string, active: () => boolean) {
  const todo = rows.filter((r) => !r.result);
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let row = todo.shift(); row && active(); row = todo.shift()) {
        row.result = await fetchResult(base, row.height, denom).catch(() => null);
      }
    })
  );
}

export async function fetchMaxGas(base: string): Promise<number> {
  return Number((await rpc(base, '/consensus_params')).consensus_params.block.max_gas);
}
