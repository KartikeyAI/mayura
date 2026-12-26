import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sourceStyleErrors } from './source-style.mjs';

test('checks physical source lines including the first and last', () => {
  assert.deepEqual(sourceStyleErrors('const a = 1;\n  // two spaces\n   * doc\n'), []);
  assert.deepEqual(sourceStyleErrors(''), []);
  assert.deepEqual(sourceStyleErrors('\uFEFFx\n\tx\n x\n  x \nx\r\nx'), [
    '1: unexpected byte order mark', '2: tab indentation', '3: uneven indentation',
    '4: trailing whitespace', '5: carriage return', '6: missing final newline',
  ]);
});

test('diagnostics contain no source text and reject invalid UTF-8', () => {
  assert.deepEqual(sourceStyleErrors('  sensitive text \n'), ['1: trailing whitespace']);
  assert.throws(() => sourceStyleErrors(Buffer.from([0xff])), /utf-8/i);
});
