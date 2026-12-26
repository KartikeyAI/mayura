import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolve } from 'node:path';
import { assessCoverage } from './check-coverage.mjs';

const core = 'packages/core/src/index.ts';
const ui = 'extensions/ui/src/components/chat.tsx';
const files = [core, ui, 'packages/core/src/types.d.ts', 'packages/core/test/core.test.ts'];
const row = (covered, total) => ({ statements: { covered, total, pct: 100 } });
const report = () => ({
  total: row(8, 10),
  [resolve('packages/core/src/types.d.ts')]: row(0, 0),
  [resolve(core)]: row(8, 8),
  [resolve(ui)]: row(0, 2),
});

test('counts statements across source files, including untouched modules, at the exact Silver boundary', () => {
  assert.deepEqual(assessCoverage(files, report()), { covered: 8, total: 10, files: 3, meetsTarget: true });
  const below = { ...report(), total: row(79999, 100000), [resolve(core)]: row(79999, 99998) };
  assert.equal(assessCoverage(files, below).meetsTarget, false);
});

test('rejects omitted files, extra files, empty reports and inconsistent totals', () => {
  const incomplete = report();
  delete incomplete[resolve(ui)];
  assert.throws(() => assessCoverage(files, incomplete), /Missing/);
  assert.throws(() => assessCoverage(files, { ...report(), [resolve('scripts/test.js')]: row(1, 1) }), /Unexpected/);
  assert.throws(() => assessCoverage([], { total: row(0, 0) }), /empty/);
  assert.throws(() => assessCoverage(files, { ...report(), total: row(9, 10) }), /mismatch/);
});

test('rejects impossible counts instead of trusting a rounded percentage', () => {
  for (const count of [-1, 1.5, NaN, 9, '3']) {
    assert.throws(() => assessCoverage(files, { ...report(), [resolve(core)]: row(count, 8) }), /Invalid/);
  }
});
