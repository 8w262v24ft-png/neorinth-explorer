<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { get } from '@/libs/http';
import { useBlockchain, useTxDialog, useWalletStore } from '@/stores';
import { broadcast, fromBase, gasPrice, getAccount, readAddress, simulate, toBase, type Coin, type Msg, type Tx } from './tx';
import { CHAIN_ID, errorText, sign } from './wallets';

const { t } = useI18n();
const store = useTxDialog();
const wallet = useWalletStore();
const chain = computed(() => useBlockchain().current);

const MIN_FEE = 2_000_000_000_000_000n;
const BLOCK_TIME = 6000;
const STAKING = '/cosmos/staking/v1beta1';

const type = computed(() => store.type);
const target = computed(() => String(store.params.validator_address || ''));
const proposal = computed(() => String(store.params.proposal_id || ''));
const native = computed(() => chain.value?.assets[0]?.base || 'aneorinth');
const needsAmount = computed(() => ['send', 'delegate', 'redelegate', 'unbond', 'deposit'].includes(type.value));

const form = reactive({ recipient: '', amount: '', denom: '', validator: '', option: 0, memo: '', fee: '', gas: '' });
const advanced = ref(false);
const state = ref<'input' | 'sending' | 'waiting' | 'done'>('input');
const error = ref('');
const hash = ref('');
const balances = ref<Coin[]>([]);
const delegated = ref<Coin>();
const validators = ref<any[]>([]);
const rewards = ref<any[]>([]);

// Only the own token has a known unit; everything else is shown as the chain stores it
const exponent = (denom: string) => (denom === native.value ? 18 : 0);
const symbol = (denom: string) => (denom === native.value ? chain.value?.assets[0]?.symbol || denom : denom.slice(0, 16));
const show = (c?: Coin) => (c ? `${fromBase(c.amount, exponent(c.denom))} ${symbol(c.denom)}` : '–');
const available = computed(() =>
  ['redelegate', 'unbond'].includes(type.value) ? delegated.value : balances.value.find((x) => x.denom === form.denom)
);
const sourceName = computed(
  () => validators.value.find((v) => v.operator_address === target.value)?.description.moniker || target.value
);
const short = (address: string) => `${address.slice(0, 16)}…${address.slice(-6)}`;
const choices = computed(() =>
  validators.value.filter((v) => type.value !== 'redelegate' || v.operator_address !== target.value)
);

// What will really be signed, so that a typing error is seen before confirming
const amountPreview = computed(() => {
  const denom = available.value?.denom || form.denom;
  const amount = toBase(form.amount, exponent(denom));
  return amount ? show({ denom, amount }) : '';
});
const recipientPreview = computed(() =>
  /^\s*0x/i.test(form.recipient) ? readAddress(form.recipient, chain.value?.bech32Prefix || 'neorinth') || '' : ''
);

let run = 0;
watch(
  () => store.opened,
  async (open) => {
    const now = ++run; // closing also ends what is still running
    if (!open) return;
    Object.assign(form, { recipient: '', amount: '', denom: native.value, option: 0, memo: '', fee: '', gas: '' });
    form.validator = type.value === 'delegate' ? target.value : '';
    advanced.value = false;
    state.value = 'input';
    error.value = hash.value = '';
    balances.value = [];
    validators.value = [];
    rewards.value = [];
    delegated.value = undefined;
    const { sender, endpoint } = store;
    if (!sender || !endpoint) return;
    const load = (path: string, set: (x: any) => void) =>
      get(endpoint + path)
        .then((x) => now === run && set(x))
        .catch((e) => now === run && (error.value = errorText(e, t)));
    await Promise.all([
      load(`/cosmos/bank/v1beta1/balances/${sender}?pagination.limit=200`, (x) => (balances.value = x.balances || [])),
      ['delegate', 'redelegate'].includes(type.value) &&
        load(`${STAKING}/validators?pagination.limit=300`, (x) => {
          const active = (v: any) => (v.status === 'BOND_STATUS_BONDED' ? 0 : 1);
          validators.value = (x.validators || []).sort((a: any, b: any) => active(a) - active(b));
        }),
      ['redelegate', 'unbond'].includes(type.value) &&
        load(`${STAKING}/validators/${target.value}/delegations/${sender}`, (x) => {
          delegated.value = x.delegation_response?.balance;
        }),
      ['withdraw', 'withdraw_commission'].includes(type.value) &&
        load(`/cosmos/distribution/v1beta1/delegators/${sender}/rewards`, (x) => (rewards.value = x.rewards || [])),
    ]);
  }
);

function messages(): Msg[] {
  const sender = store.sender;
  let coin: Coin = { denom: '', amount: '' };
  if (needsAmount.value) {
    const denom = available.value?.denom || form.denom;
    const amount = toBase(form.amount, exponent(denom));
    if (!amount) throw new Error(t('dialog.bad_amount'));
    if (available.value && BigInt(amount) > BigInt(available.value.amount)) throw new Error(t('dialog.too_much'));
    coin = { denom, amount };
  }
  const withdraw = rewards.value.map((r) => ({
    typeUrl: '/cosmos.distribution.v1beta1.MsgWithdrawDelegatorReward',
    value: { delegatorAddress: sender, validatorAddress: r.validator_address },
  }));
  const validator = (address: string) => {
    if (!address) throw new Error(t('dialog.no_validator'));
    return address;
  };
  switch (type.value) {
    case 'send': {
      const to = readAddress(form.recipient, chain.value?.bech32Prefix || 'neorinth');
      if (!to) throw new Error(t('dialog.bad_address'));
      return [{ typeUrl: '/cosmos.bank.v1beta1.MsgSend', value: { fromAddress: sender, toAddress: to, amount: [coin] } }];
    }
    case 'delegate':
    case 'unbond':
      return [
        {
          typeUrl: `/cosmos.staking.v1beta1.${type.value === 'delegate' ? 'MsgDelegate' : 'MsgUndelegate'}`,
          value: {
            delegatorAddress: sender,
            validatorAddress: validator(type.value === 'delegate' ? form.validator : target.value),
            amount: coin,
          },
        },
      ];
    case 'redelegate':
      return [
        {
          typeUrl: '/cosmos.staking.v1beta1.MsgBeginRedelegate',
          value: {
            delegatorAddress: sender,
            validatorSrcAddress: target.value,
            validatorDstAddress: validator(form.validator),
            amount: coin,
          },
        },
      ];
    case 'withdraw':
      if (!withdraw.length) throw new Error(t('dialog.no_rewards'));
      return withdraw;
    case 'withdraw_commission':
      // The operator address of a validator is the same account with another prefix
      if (readAddress(target.value, 'neorinthvaloper') !== wallet.operatorAddress) throw new Error(t('dialog.not_validator'));
      return [
        ...withdraw,
        {
          typeUrl: '/cosmos.distribution.v1beta1.MsgWithdrawValidatorCommission',
          value: { validatorAddress: target.value },
        },
      ];
    case 'vote':
      if (!form.option) throw new Error(t('dialog.no_option'));
      return [
        {
          typeUrl: '/cosmos.gov.v1.MsgVote',
          value: { proposalId: BigInt(proposal.value), voter: sender, option: Number(form.option), metadata: '' },
        },
      ];
    case 'deposit':
      return [
        {
          typeUrl: '/cosmos.gov.v1.MsgDeposit',
          value: { proposalId: BigInt(proposal.value), depositor: sender, amount: [coin] },
        },
      ];
  }
  throw new Error(type.value);
}

async function send() {
  if (state.value !== 'input') return;
  const now = run;
  error.value = '';
  try {
    const { sender, endpoint } = store;
    const msgs = messages();
    state.value = 'sending';
    const tx: Tx = {
      signer: sender,
      messages: msgs,
      memo: form.memo,
      chainId: CHAIN_ID,
      fee: { gas: '400000', amount: [{ denom: native.value, amount: MIN_FEE.toString() }] },
      ...(await getAccount(endpoint, sender)),
    };
    // Values entered by hand win. Otherwise the chain estimates the gas and the fee follows from it.
    const gas = Number(form.gas) || Math.ceil((await simulate(endpoint, tx)) * 1.5);
    const needed = BigInt(gas) * (await gasPrice(endpoint, BigInt(chain.value?.keplrPriceStep?.low || 5_000_000_000)));
    const fee = form.fee ? toBase(form.fee, 18) : (needed > MIN_FEE ? needed : MIN_FEE).toString();
    if (!fee) throw new Error(t('dialog.bad_fee'));
    tx.fee = { gas: String(gas), amount: [{ denom: native.value, amount: fee }] };
    if (now !== run) return;
    const bytes = await sign(wallet.connectedWallet.wallet, tx);
    if (now !== run) return;
    const id = await broadcast(endpoint, bytes);
    if (now === run) {
      hash.value = id;
      state.value = 'waiting';
    }
    await confirm(endpoint, id, now);
  } catch (e) {
    if (now !== run) return;
    error.value = errorText(e, t);
    state.value = hash.value ? 'done' : 'input';
  }
}

async function confirm(endpoint: string, id: string, now: number) {
  for (let i = 0; i < 8; i++) {
    await new Promise((r) => setTimeout(r, i ? BLOCK_TIME / 2 : BLOCK_TIME));
    const res = await fetch(`${endpoint}/cosmos/tx/v1beta1/txs/${id}`).catch(() => undefined);
    if (!res?.ok) continue;
    const { tx_response } = await res.json();
    if (!tx_response) continue;
    if (!tx_response.code) store.confirmed();
    if (now !== run) return;
    if (tx_response.code) error.value = tx_response.raw_log;
    state.value = 'done';
    return;
  }
  throw new Error('timeout');
}
</script>

<template>
  <div class="modal" :class="{ 'modal-open': store.opened }" @click.self="store.close()" @keydown.esc="store.close()">
    <form v-if="store.opened" class="modal-box relative p-5 text-main" role="dialog" aria-modal="true" @submit.prevent="send">
      <button type="button" class="btn btn-sm btn-circle absolute right-4 top-4" :aria-label="$t('dialog.close')" @click="store.close()">
        ✕
      </button>
      <h3 class="text-lg font-bold mb-3">{{ $t(`dialog.${type}`) }}</h3>

      <p v-if="!store.sender" class="py-6 text-center">{{ $t('dialog.no_wallet') }}</p>
      <p v-else-if="type === 'transfer'" class="py-4">{{ $t('dialog.no_transfer') }}</p>

      <template v-else-if="!hash">
        <div class="text-sm text-secondary mb-1">{{ $t('dialog.sender') }}</div>
        <div class="break-all text-sm mb-3" data-test="sender">{{ store.sender }}</div>

        <template v-if="type === 'send'">
          <label v-if="balances.length > 1" class="flex flex-col">
            <span class="field-label">{{ $t('dialog.token') }}</span>
            <select v-model="form.denom" class="select w-full">
              <option v-for="b in balances" :key="b.denom" :value="b.denom">{{ show(b) }}</option>
            </select>
          </label>
          <label class="flex flex-col">
            <span class="field-label">{{ $t('dialog.recipient') }}</span>
            <input v-model="form.recipient" name="recipient" class="input w-full" placeholder="neorinth1… / 0x…" autocomplete="off" autocapitalize="off" spellcheck="false" />
            <span v-if="recipientPreview" class="break-all text-xs text-secondary mt-1" data-test="recipient-preview">= {{ recipientPreview }}</span>
          </label>
        </template>

        <template v-if="type === 'redelegate' || type === 'unbond'">
          <div class="text-sm text-secondary mb-1">{{ $t('dialog.from_validator') }}</div>
          <div class="break-all text-sm mb-2">
            {{ sourceName }}
            <div class="text-xs text-secondary">{{ target }}</div>
          </div>
        </template>
        <label v-if="type === 'delegate' || type === 'redelegate'" class="flex flex-col">
          <span class="field-label">{{ $t(type === 'delegate' ? 'dialog.validator' : 'dialog.to_validator') }}</span>
          <select v-model="form.validator" name="validator" class="select w-full">
            <option value="">{{ $t('dialog.choose') }}</option>
            <option v-for="v in choices" :key="v.operator_address" :value="v.operator_address">
              {{ v.description.moniker }} – {{ short(v.operator_address) }} ({{ +(Number(v.commission.commission_rates.rate) * 100).toFixed(2) }}%){{
                v.status === 'BOND_STATUS_BONDED' ? '' : ` – ${$t('dialog.inactive')}`
              }}
            </option>
          </select>
          <span v-if="form.validator" class="break-all text-xs text-secondary mt-1">{{ form.validator }}</span>
        </label>

        <p v-if="type === 'vote' || type === 'deposit'" class="mb-2 break-words font-semibold" data-test="proposal">
          #{{ proposal }} {{ store.params.title }}
        </p>

        <label v-if="needsAmount" class="flex flex-col">
          <span class="field-label">
            {{ $t('dialog.amount') }}
            <span data-test="available">{{ $t('dialog.available') }}: {{ show(available) }}</span>
          </span>
          <span class="flex items-center gap-2">
            <input v-model="form.amount" name="amount" class="input flex-1 w-0" inputmode="decimal" placeholder="0" autocomplete="off" />
            <span class="text-sm">{{ symbol(available?.denom || form.denom) }}</span>
          </span>
          <span v-if="amountPreview" class="break-all text-xs text-secondary mt-1" data-test="amount-preview">= {{ amountPreview }}</span>
        </label>

        <p v-if="type === 'withdraw'" class="py-2">{{ $t('dialog.withdraw_info', { n: rewards.length }) }}</p>
        <p v-if="type === 'withdraw_commission'" class="py-2">{{ $t('dialog.commission_info') }}</p>

        <fieldset v-if="type === 'vote'" class="grid gap-1 py-2">
          <label v-for="[value, key] in [[1, 'yes'], [3, 'no'], [4, 'veto'], [2, 'abstain']]" :key="key" class="flex items-center gap-3 py-2 cursor-pointer">
            <input v-model="form.option" type="radio" name="option" class="radio radio-primary" :value="value" />
            {{ $t(`dialog.${key}`) }}
          </label>
        </fieldset>

        <div v-if="advanced">
          <label class="flex flex-col">
            <span class="field-label">{{ $t('dialog.memo') }}</span>
            <input v-model="form.memo" name="memo" class="input w-full" maxlength="256" />
          </label>
          <label class="flex flex-col">
            <span class="field-label">{{ $t('dialog.fee') }}</span>
            <input v-model="form.fee" name="fee" class="input w-full" inputmode="decimal" :placeholder="$t('dialog.auto')" />
          </label>
          <label class="flex flex-col">
            <span class="field-label">Gas</span>
            <input v-model="form.gas" name="gas" class="input w-full" inputmode="numeric" :placeholder="$t('dialog.auto')" />
          </label>
        </div>

        <p v-if="error" class="text-error break-words mt-4" role="alert">{{ error }}</p>
        <div class="modal-action flex justify-between items-center">
          <label class="flex items-center gap-2 cursor-pointer">
            <input v-model="advanced" type="checkbox" class="checkbox checkbox-sm checkbox-primary" />
            {{ $t('dialog.advanced') }}
          </label>
          <button type="submit" class="btn btn-primary" :disabled="state === 'sending'">
            <span v-if="state === 'sending'" class="loading loading-spinner"></span>
            {{ $t('dialog.submit') }}
          </button>
        </div>
      </template>

      <div v-else class="py-6 text-center" data-test="result" :data-state="error ? 'error' : state">
        <p v-if="error" class="text-error break-words" role="alert">
          {{ error === 'timeout' ? $t('dialog.timeout') : error }}
        </p>
        <p v-else-if="state === 'done'" class="text-yes text-lg">{{ $t('dialog.done') }}</p>
        <p v-else><span class="loading loading-spinner mr-2 align-middle"></span>{{ $t('dialog.waiting') }}</p>
        <button type="button" class="btn btn-ghost mt-6" @click="store.view(hash)">{{ $t('dialog.view') }}</button>
      </div>
    </form>
  </div>
</template>
