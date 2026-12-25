import { generateKeyPairSync } from 'node:crypto';
import { expect, it } from 'vitest';

it('accepts only the pinned public key option in disposable MySQL crash fixtures', async () => {
  const { mysqlUri } = await import(new URL('./fixtures/mysql.mjs', import.meta.url).href);
  const base = 'mysql://tester@127.0.0.1:13306/mayura_test_' + 'a'.repeat(32);
  const { publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const query = new URLSearchParams({ serverPublicKey: publicKey.export({ type: 'spki', format: 'pem' }).toString() });
  const pinned = base + '?' + query;
  expect(mysqlUri({ uri: base })).toBe(base);
  expect(mysqlUri({ uri: pinned })).toBe(pinned);
  for (const uri of [
    pinned.replace('127.0.0.1', 'db.example'), pinned.replace('mayura_test_', 'other_'),
    pinned + '&' + query, pinned + '&multipleStatements=true', pinned + '#fragment',
    base + '?allowPublicKeyRetrieval=true', base + '?serverPublicKey=invalid',
  ]) expect(() => mysqlUri({ uri })).toThrow('Unexpected MySQL fixture uri.');
});
