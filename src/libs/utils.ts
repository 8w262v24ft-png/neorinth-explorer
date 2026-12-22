import i18n from '@/plugins/i18n';
export function getLocalObject(name: string) {
  const text = localStorage.getItem(name);
  if (text) {
    return JSON.parse(text);
  }
  return null;
}

export function getLocalChains() {
  return 'osmosis';
}

/** A reverted EVM call is included with code 0 and only says so in an event. Returns the reason, or '' if it worked. */
export function txError(tx: any): string {
  if (Number(tx?.code)) return tx.raw_log || `code ${tx.code}`;
  const failed = (tx?.events || [])
    .filter((e: any) => e.type === 'ethereum_tx')
    .flatMap((e: any) => e.attributes)
    .find((a: any) => a.key === 'ethereumTxFailed');
  return failed ? failed.value || 'execution reverted' : '';
}

export const percent = (num: number) => {
  return parseFloat((num * 100).toFixed(2));
};

export function stringToUint8Array(str: string) {
  const arr = [];
  for (let i = 0, j = str.length; i < j; ++i) {
    arr.push(str.charCodeAt(i));
  }
  return new Uint8Array(arr);
}

export function uint8ArrayToString(arr: Uint8Array) {
  let str = '';
  for (let i = 0, j = arr.length; i < j; ++i) {
    str += String.fromCharCode(arr[i]);
  }
  return str;
}

const COUNT_ABBRS = ['', 'K', 'M', 'B', 't', 'q', 's', 'S', 'o', 'n', 'd', 'U', 'D', 'T', 'Qt', 'Qd', 'Sd', 'St'];

export function formatNumber(count: number, withAbbr = false, decimals = 2) {
  const i = count === 0 ? count : Math.floor(Math.log(count) / Math.log(1000));
  let result: any = parseFloat((count / 1000 ** i).toFixed(decimals));
  if (withAbbr && COUNT_ABBRS[i]) {
    result += `${COUNT_ABBRS[i]}`;
  }
  return result;
}

export function formatTokenAmount(assets: any, tokenAmount: any, decimals = 2, tokenDenom = 'uatom', format = true) {
  const denom =
    typeof tokenDenom === 'string'
      ? tokenDenom
      : // @ts-ignore
        tokenDenom?.denom_trace?.base_denom;
  let amount = 0;
  const asset = assets.find((a: any) => a.base === denom);
  let exp = asset ? asset.exponent : String(denom).startsWith('gravity') ? 18 : 6;
  const config = Object.values(getLocalChains());

  amount = Number(Number(tokenAmount)) / 10 ** exp;
  if (amount > 10) {
    if (format) {
      return numberWithCommas(parseFloat(amount.toFixed(decimals)));
    }
    return parseFloat(amount.toFixed(decimals));
  }
  return parseFloat(amount.toFixed(exp));
}

export function numberWithCommas(x: any) {
  const parts = x.toString().split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}

export function isToken(value: string) {
  let is = false;
  if (Array.isArray(value)) {
    is = value.findIndex((x) => Object.keys(x).includes('denom')) > -1;
  } else {
    is = Object.keys(value).includes('denom');
  }
  return is;
}
export function isStringArray(value: any) {
  let is = false;
  if (Array.isArray(value)) {
    is = value.findIndex((x) => typeof x === 'string') > -1;
  }
  return is;
}

export function isHexAddress(v: any) {
  // const re = /^[A-Z\d]{40}$/
  // return re.test(v)
  return v.length === 28;
}

export function isBech32Address(v?: string) {
  if (!v) return '';
  const pattern = /^[a-z\d]+1[a-z\d]{38}$/g;
  return String(v).search(pattern) > -1;
}

export function formatSeconds(value?: string) {
  if (!value) return '';
  const duration = Number(value.replace(/s/, ''));
  const { t } = i18n.global;
  for (const [unit, seconds] of [['days', 86400], ['hours', 3600], ['minutes', 60]] as const) {
    if (duration > seconds) return `${Number((duration / seconds).toFixed(1))} ${t(`ui.${unit}`)}`;
  }
  return value;
}
