// Run with: yarn test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checksumOk, fromBase, fromEth, readAddress, toBase, toEth } from '../src/wallet/tx.ts';

const GOOD = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'; // example of EIP-55

test('0x addresses: checksum of upper and lower case', () => {
  for (const a of [GOOD, '0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359', '0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb'])
    assert.ok(checksumOk(a), a);
  assert.ok(checksumOk(GOOD.toLowerCase()));
  assert.equal(readAddress(GOOD.replace('BeAed', 'BeAee'), 'neorinth'), undefined);
  assert.equal(readAddress(GOOD, 'neorinth'), fromEth(GOOD, 'neorinth'));
});

test('bech32 addresses: prefix and checksum', () => {
  const own = fromEth(GOOD, 'neorinth');
  assert.equal(readAddress(` ${own} `, 'neorinth'), own);
  assert.equal(toEth(own), GOOD.toLowerCase());
  assert.equal(readAddress(fromEth(GOOD, 'cosmos'), 'neorinth'), undefined);
  assert.equal(readAddress(own.slice(0, -1) + (own.endsWith('q') ? 'p' : 'q'), 'neorinth'), undefined);
});

test('amounts are exact', () => {
  assert.equal(toBase('1.5', 18), '1500000000000000000');
  assert.equal(toBase('0,000000000000000001', 18), '1');
  for (const bad of ['', '0', '-1', '1e5', '1.2.3', '1,000.00', '0.0000000000000000001', 'NaN'])
    assert.equal(toBase(bad, 18), undefined, bad);
  assert.equal(fromBase('1500000000000000000', 18), '1.5');
  assert.equal(fromBase('123456789012345678901234567', 18), '123456789.012345678901234567');
});
