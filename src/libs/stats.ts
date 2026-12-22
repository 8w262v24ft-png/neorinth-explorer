import { get } from '@/libs/http';
import { amountOf, fetchResult, rpc, type BlockResult } from '@/libs/blockRows';

/**
 * Statistics without an indexer: everything is computed in the browser from
 * the node's own RPC and REST endpoints.
 */
export type Unit = 'count' | 'token' | 'percent' | 'seconds' | 'gwei' | 'bytes';
export interface Metric {
  id: string;
  group: 'accounts' | 'transactions' | 'blocks' | 'gas' | 'token';
  unit: Unit;
  zero: boolean; // y axis starts at zero; otherwise it zooms in on the values
}
export const METRICS: Metric[] = [
  { id: 'accountsGrowth', group: 'accounts', unit: 'count', zero: true },
  { id: 'activeAccounts', group: 'accounts', unit: 'count', zero: true },
  { id: 'newAccounts', group: 'accounts', unit: 'count', zero: true },
  { id: 'newTxns', group: 'transactions', unit: 'count', zero: true },
  { id: 'txnsGrowth', group: 'transactions', unit: 'count', zero: true },
  { id: 'txnsFee', group: 'transactions', unit: 'token', zero: true },
  { id: 'averageTxnFee', group: 'transactions', unit: 'token', zero: true },
  { id: 'txnsSuccessRate', group: 'transactions', unit: 'percent', zero: true },
  { id: 'newBlocks', group: 'blocks', unit: 'count', zero: true },
  { id: 'averageBlockTime', group: 'blocks', unit: 'seconds', zero: true },
  { id: 'averageBlockSize', group: 'blocks', unit: 'bytes', zero: true },
  { id: 'blockRewards', group: 'blocks', unit: 'token', zero: true },
  { id: 'gasUsed', group: 'gas', unit: 'count', zero: true },
  { id: 'baseFee', group: 'gas', unit: 'gwei', zero: true },
  { id: 'totalSupply', group: 'token', unit: 'token', zero: false },
  { id: 'inflation', group: 'token', unit: 'percent', zero: false },
  { id: 'bondedRatio', group: 'token', unit: 'percent', zero: false },
];

const HOUR = 3600e3;
const DAY = 24 * HOUR;
export const RANGES: { id: string; ms: number }[] = [
  { id: 'all', ms: Infinity },
  { id: '1D', ms: DAY },
  { id: '1W', ms: 7 * DAY },
  { id: '1M', ms: 30 * DAY },
  { id: '3M', ms: 91 * DAY },
  { id: '1Y', ms: 365 * DAY },
];
const STEPS = [
  ...[1, 5, 10, 15, 30].map((m) => m * 60e3),
  ...[1, 2, 3, 6, 12].map((h) => h * HOUR),
  ...[1, 2, 7, 14, 30, 91, 365].map((d) => d * DAY),
];
const MAX_POINTS = 32;
const TX_PER_PAGE = 100;
export const TX_CAP = 1000;
const PARALLEL = 6;

export interface Tx {
  hash: string;
  time: number;
  ok: boolean;
  fee: number; // in base units
  gas: number;
  sender: string;
}
export interface Bucket {
  start: number;
  end: number;
}
export interface Stats {
  buckets: Bucket[];
  series: Record<string, (number | null)[]>; // token amounts in whole tokens
  latest: { height: number; time: number; result?: BlockResult };
  blockTime: number;
  txs: Tx[];
  totalTxs: number;
  complete: boolean; // false if only the newest TX_CAP transactions were read
}

interface Meta {
  height: number;
  time: number;
  size: number;
}

async function pool<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let i = next++; i < items.length; i = next++) out[i] = await work(items[i]);
    })
  );
  return out;
}

const metaCache = new Map<string, Map<number, Meta>>();
async function metas(base: string, low: number, high: number): Promise<Meta[]> {
  const r = await rpc(base, `/blockchain?minHeight=${low}&maxHeight=${high}`);
  const cache = metaCache.get(base) || new Map<number, Meta>();
  metaCache.set(base, cache);
  return (r.block_metas as any[]).map((m) => {
    const meta = { height: Number(m.header.height), time: Date.parse(m.header.time), size: Number(m.block_size) };
    cache.set(meta.height, meta);
    return meta;
  });
}

/** The newest block that is not younger than `t`, between two known blocks around `t`. */
async function blockAt(base: string, t: number, first: Meta, last: Meta): Promise<Meta> {
  if (t >= last.time) return last;
  let lo = first;
  let hi = last;
  const narrow = (list: Iterable<Meta>) => {
    for (const m of list) {
      if (m.time <= t && m.height > lo.height) lo = m;
      if (m.time > t && m.height < hi.height) hi = m;
    }
  };
  narrow(metaCache.get(base)?.values() || []);
  for (let round = 0; hi.height - lo.height > 1; round++) {
    const share = round % 3 === 2 ? 0.5 : (t - lo.time) / (hi.time - lo.time);
    const guess = Math.round(lo.height + share * (hi.height - lo.height));
    const low = Math.min(Math.max(lo.height + 1, guess - 10), hi.height - 1);
    const found = await metas(base, low, Math.min(hi.height - 1, low + 19));
    if (!found.length) throw new Error(`no block headers from height ${low}`);
    narrow(found);
  }
  return lo;
}

const txCache = new Map<string, { txs: Tx[]; total: number }>();
async function loadTxs(rest: string, denom: string) {
  const known = txCache.get(rest);
  const seen = new Set(known?.txs.map((x) => x.hash));
  const fresh: Tx[] = [];
  let total = 0;
  for (let page = 1; page <= TX_CAP / TX_PER_PAGE; page++) {
    const query = encodeURIComponent('tx.height>0');
    const res = await get(
      `${rest.replace(/\/$/, '')}/cosmos/tx/v1beta1/txs?query=${query}&page=${page}&limit=${TX_PER_PAGE}&order_by=ORDER_BY_DESC`
    );
    if (!Array.isArray(res?.tx_responses)) throw new Error(res?.message || 'unexpected response');
    total = Number(res.total || 0);
    let met = false;
    for (const t of res.tx_responses) {
      if (seen.has(t.txhash)) {
        met = !!known;
        continue;
      }
      seen.add(t.txhash);
      const attr = (type: string, key: string): string | undefined =>
        (t.events as any[])
          .filter((e) => e.type === type)
          .flatMap((e) => e.attributes)
          .find((a) => a.key === key)?.value;
      fresh.push({
        hash: t.txhash,
        time: Date.parse(t.timestamp),
        // a reverted EVM call is included with code 0 and says so in an event
        ok: Number(t.code) === 0 && !attr('ethereum_tx', 'ethereumTxFailed'),
        fee: Number(amountOf(attr('tx', 'fee'), denom)),
        gas: Number(t.gas_used || 0),
        sender: attr('tx', 'fee_payer') || attr('message', 'sender') || '',
      });
    }
    if (met || page * TX_PER_PAGE >= total) break;
  }
  const txs = [...fresh, ...(known?.txs || [])].sort((a, b) => b.time - a.time).slice(0, TX_CAP);
  txCache.set(rest, { txs, total });
  return { txs, total };
}

function makeBuckets(from: number, to: number): Bucket[] {
  const step = STEPS.find((s) => (to - from) / s <= MAX_POINTS - 2) || STEPS[STEPS.length - 1];
  const offset = new Date(to).getTimezoneOffset() * 60e3; // days start at local midnight
  const out = [];
  for (let start = Math.floor((from - offset) / step) * step + offset; start <= to; start += step) {
    out.push({ start, end: start + step });
  }
  return out;
}

const average = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

export async function loadStats(
  endpoints: { rpc: string; rest: string },
  token: { denom: string; decimals: number },
  range: number
): Promise<Stats> {
  const base = endpoints.rpc;
  const [status, { txs, total }] = await Promise.all([rpc(base, '/status'), loadTxs(endpoints.rest, token.denom)]);
  const s = status.sync_info;
  const last: Meta = { height: Number(s.latest_block_height), time: Date.parse(s.latest_block_time), size: 0 };
  const first: Meta = { height: Number(s.earliest_block_height), time: Date.parse(s.earliest_block_time), size: 0 };
  const recent = (await metas(base, Math.max(first.height, last.height - 19), last.height)).sort(
    (a, b) => b.height - a.height
  );
  const oldest = recent[recent.length - 1];
  const blockTime = recent.length > 1 ? (recent[0].time - oldest.time) / 1000 / (recent.length - 1) : 0;

  const buckets = makeBuckets(Math.max(first.time, last.time - range), last.time);
  // blocks at the edges of all buckets, and what the last block of each bucket reported
  const edges = await pool([buckets[0].start, ...buckets.map((b) => b.end)], (t) => blockAt(base, t, first, last));
  const results = await pool(edges.slice(1), (m) => fetchResult(base, m.height, token.denom).catch(() => undefined));
  const cached = [...(metaCache.get(base)?.values() || [])];

  const unit = 10 ** token.decimals;
  const complete = txs.length >= total;
  const coveredFrom = complete ? -Infinity : txs[txs.length - 1].time;
  const firstSent = new Map<string, number>();
  if (complete) txs.forEach((t) => t.sender && firstSent.set(t.sender, t.time)); // newest first: oldest wins

  const series: Stats['series'] = Object.fromEntries(METRICS.map((m) => [m.id, []]));
  buckets.forEach((b, i) => {
    const put = (id: string, v: number | null | undefined) => series[id].push(v === undefined ? null : v);
    const mine = txs.filter((t) => t.time >= b.start && t.time < b.end);
    const covered = b.start >= coveredFrom;
    const fees = mine.reduce((sum, t) => sum + t.fee, 0) / unit;
    const later = txs.filter((t) => t.time >= b.end).length;
    const starts = [...firstSent.values()];
    put('activeAccounts', covered ? new Set(mine.map((t) => t.sender).filter(Boolean)).size : null);
    put('newAccounts', complete ? starts.filter((t) => t >= b.start && t < b.end).length : null);
    put('accountsGrowth', complete ? starts.filter((t) => t < b.end).length : null);
    put('newTxns', covered ? mine.length : null);
    put('txnsGrowth', covered ? total - later : null);
    put('txnsFee', covered ? fees : null);
    put('averageTxnFee', mine.length && covered ? fees / mine.length : null);
    put('txnsSuccessRate', mine.length && covered ? (mine.filter((t) => t.ok).length / mine.length) * 100 : null);
    put('gasUsed', covered ? mine.reduce((sum, t) => sum + t.gas, 0) : null);

    const from = edges[i];
    const to = edges[i + 1];
    const count = to.height - from.height;
    const isFirst = i === 0 && from.height === first.height && b.start <= first.time;
    put('newBlocks', count + (isFirst ? 1 : 0));
    put('averageBlockTime', count ? (to.time - from.time) / 1000 / count : null);
    put('averageBlockSize', average(cached.filter((m) => m.time >= b.start && m.time < b.end).map((m) => m.size)));
    const r = count || isFirst ? results[i] : undefined;
    const percent = (v?: number) => (v === undefined ? undefined : v * 100);
    put('blockRewards', r && Number(r.minted) / unit);
    put('baseFee', r?.baseFee === undefined ? undefined : r.baseFee / 1e9);
    put('totalSupply', r?.supply === undefined ? undefined : r.supply / unit);
    put('inflation', percent(r?.inflation));
    put('bondedRatio', percent(r?.bondedRatio));
  });
  return {
    buckets,
    series,
    latest: { height: last.height, time: last.time, result: results[results.length - 1] },
    blockTime,
    txs,
    totalTxs: total,
    complete,
  };
}

export function formatValue(v: number, unit: Unit, digits?: number): string {
  const max = digits ?? { count: 2, token: 8, percent: 4, seconds: 2, gwei: 4, bytes: 0 }[unit];
  const n = v.toLocaleString('en-US', { maximumFractionDigits: max, minimumFractionDigits: digits ?? 0 });
  return n + { count: '', token: '', percent: '%', seconds: ' s', gwei: '', bytes: '' }[unit];
}
