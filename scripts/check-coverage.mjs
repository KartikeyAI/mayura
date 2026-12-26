import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

/** Reject incomplete reports before comparing exact statement counts to Silver's 80% target. */
export function assessCoverage(tracked, report) {
  const missing = new Set(tracked
    .filter(file => /^(packages|extensions)\/[^/]+\/src\/.*\.(?:[jt]sx?|[cm][jt]s)$/u.test(file))
    .map(file => resolve(root, file)));
  const files = missing.size;
  let covered = 0;
  let total = 0;
  for (const [file, metrics] of Object.entries(report)) {
    if (file === 'total') continue;
    if (!missing.delete(resolve(root, file))) throw new Error('Unexpected source in coverage report: ' + file);
    const counts = metrics?.statements;
    if (!Number.isSafeInteger(counts?.covered) || !Number.isSafeInteger(counts.total)
      || counts.covered < 0 || counts.covered > counts.total) throw new Error('Invalid statement counts for ' + file);
    covered += counts.covered;
    total += counts.total;
  }
  if (missing.size) throw new Error('Missing coverage for ' + missing.size + ' tracked files including ' + [...missing][0]);
  if (!total) throw new Error('Coverage report is empty');
  if (report.total?.statements?.covered !== covered || report.total.statements.total !== total) {
    throw new Error('Coverage aggregate mismatch');
  }
  return { covered, total, files, meetsTarget: covered * 5 >= total * 4 };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== '--silver')) throw new Error('Expected only --silver');
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0');
  const report = JSON.parse(readFileSync(resolve(root, 'coverage/coverage-summary.json'), 'utf8'));
  const result = assessCoverage(tracked, report);
  console.log('Framework and extension statement coverage', result);
  if (!result.meetsTarget) {
    console.warn('Below the OpenSSF Silver 80% statement target.');
    if (args.length) process.exitCode = 1;
  }
}
