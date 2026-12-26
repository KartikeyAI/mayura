import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/** Enforce the repository's source layout without printing file contents to CI. */
export function sourceStyleErrors(bytes) {
  const source = typeof bytes === 'string' ? bytes : utf8.decode(bytes);
  const errors = [];
  if (source.startsWith('\uFEFF')) errors.push('1: unexpected byte order mark');
  const lines = source.split('\n');
  for (const [index, line] of lines.entries()) {
    const at = (reason) => errors.push((index + 1) + ': ' + reason);
    if (line.includes('\r')) at('carriage return');
    if (/[ \t]$/u.test(line)) at('trailing whitespace');
    if (/^ *\t/u.test(line)) at('tab indentation');
    // Block comments align their leading asterisk one column past the slash.
    if (/^(?:  )* [^ *\t\r]/u.test(line)) at('uneven indentation');
  }
  if (lines.at(-1)) errors.push(lines.length + ': missing final newline');
  return errors;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
    .split('\0').filter(file => /\.[cm]?[jt]sx?$/u.test(file));
  if (!files.length) throw new Error('No tracked sources found');
  for (const file of files) {
    const errors = sourceStyleErrors(readFileSync(resolve(root, file)));
    for (const error of errors) {
      console.error(JSON.stringify(file) + ':' + error);
      process.exitCode = 1;
    }
  }
  console.log('Checked ' + files.length + ' JavaScript and TypeScript files.');
}
