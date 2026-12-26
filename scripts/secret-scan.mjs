// Scan the working tree or reachable history. CI prints counts only. Local locations never include line text.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const workspace = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const patterns = [
  // PEM blocks begin a line; detection code that merely names the marker inside a string does not.
  ['private key block', /^\s*-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/],
  ['AWS access key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ['GitHub fine-grained token', /\bgithub_pat_[A-Za-z0-9_]{70,}\b/],
  ['Pinecone token', /\bpcsk_[A-Za-z0-9_-]{32,}\b/],
  ['npm token', /\bnpm_[A-Za-z0-9]{36}\b/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ['OpenAI key', /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/],
  ['Anthropic key', /\bsk-ant-[A-Za-z0-9_-]{32,}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Stripe live key', /\b(?:sk|rk)_live_[0-9A-Za-z]{24,}\b/],
  ['credentialed URL', /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@'"`]+:[^\s@'"`]{8,}@(?!127\.0\.0\.1|localhost|postgres[:/])/i],
];
// Allow only the exact published localhost fixture, never another key at the same path.
const fixture = 'packages/server-node/test/fixtures/test-only-localhost.key';
const fixtureDigest = '4d457e4e069c6e54f3daa6595699308a5cce0186d10f1c7514ad0d609ba424cf';
const limit = 8 * 1024 * 1024;
// Reviewed, immutable historical objects only. Never exempt a whole path or hostname.
const examples = new Set([
  '90e610fd429d315548021880553b2ff769dbd0e418d52221325050f56a739766', // commit discussing the MySQL placeholder
  'ae1cfeb7dcbd52f1d14449c84c8baf420bc255fcae25052ab44d84cdb19658c4', // historical MySQL guide
  '334bdfe86524a877705c910c629602edef5606bfe838ee6e372d40809fea183b', // synthetic Sentry test URL
]);

function inspect(bytes, allowFixture, report) {
  // Include binary payloads containing ASCII credentials. Never emit the matching text.
  const lines = bytes.toString('latin1').split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    for (const [kind, pattern] of patterns) {
      if (!pattern.test(line)) continue;
      if (allowFixture && kind === 'private key block' && createHash('sha256').update(bytes).digest('hex') === fixtureDigest) continue;
      report(index + 1, kind);
    }
  }
}

/** Read only local objects. A partial clone must not fetch missing content during a scan. */
function git(args, input) {
  return execFileSync('git', ['--no-replace-objects', ...args], {
    cwd: workspace, input, maxBuffer: 64 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1' },
  });
}

function workingTree(report) {
  const files = git(['ls-files', '--cached', '--others', '--exclude-standard', '-z']).toString().split('\0').filter(Boolean);
  for (const file of files) {
    const path = resolve(workspace, file);
    const stat = lstatSync(path);
    if (!stat.isFile() || stat.size > limit) throw new Error('Incomplete working tree');
    inspect(readFileSync(path), file === fixture, (line, kind) => report({ file, line, kind }));
  }
  return { filesScanned: files.length, allowances: 1 };
}

/** Batch by byte count so one large history never requires buffering its full contents. */
function history(report) {
  if (git(['rev-parse', '--is-shallow-repository']).toString().trim() !== 'false') throw new Error('Shallow history');
  const ids = git(['rev-list', '--objects', '--no-object-names', 'HEAD', '--remotes=origin', '--tags'])
    .toString().trim().split('\n');
  if (!ids.every(id => /^[0-9a-f]{40,64}$/u.test(id))) throw new Error('Invalid object list');
  const rows = git(['cat-file', '--batch-check'], ids.join('\n') + '\n').toString().trim().split('\n');
  if (rows.length !== ids.length) throw new Error('Incomplete object list');
  const scanned = { blob: 0, commit: 0, tag: 0 };
  let batch = [];
  let total = 0;
  function flush() {
    if (!batch.length) return;
    const data = git(['cat-file', '--batch'], batch.map(item => item.id).join('\n') + '\n');
    let offset = 0;
    for (const { id, type, size, header } of batch) {
      const start = offset + header.length + 1;
      const end = start + size;
      if (data.toString('ascii', offset, start) !== header + '\n' || data[end] !== 10) throw new Error('Incomplete object');
      const bytes = data.subarray(start, end);
      inspect(bytes, type === 'blob', (line, kind) => {
        if (kind === 'credentialed URL' && examples.has(createHash('sha256').update(bytes).digest('hex'))) return;
        report({ object: id, line, kind });
      });
      scanned[type]++;
      offset = end + 1;
    }
    if (offset !== data.length) throw new Error('Unexpected object data');
    batch = [];
    total = 0;
  }
  for (const [i, header] of rows.entries()) {
    const [id, type, rawSize] = header.split(' ');
    const size = Number(rawSize);
    if (id !== ids[i] || !Number.isSafeInteger(size) || size < 0) throw new Error('Missing object');
    if (type === 'tree') continue;
    if (!Object.hasOwn(scanned, type) || size > limit) throw new Error('Unsupported object');
    if (total + size > limit || batch.length >= 1024) flush();
    batch.push({ id, type, size, header });
    total += size;
  }
  flush();
  return { scanned };
}

try {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && args[0] !== '--history')) throw new Error('Unknown argument');
  let count = 0;
  const findings = [];
  const scan = args.length ? history : workingTree;
  const summary = scan(item => {
    count++;
    if (findings.length < 50) findings.push(item);
  });
  if (count) {
    // Public CI should not point to historical secrets. Use a private local checkout for triage.
    console.error(JSON.stringify({ status: 'failed', ...summary, count, ...(process.env.CI ? {} : { findings }) }));
    process.exitCode = 1;
  } else console.log(JSON.stringify({ status: 'passed', ...summary }));
} catch {
  console.error('Credential scan incomplete. Check Git history depth, missing files, regular file types and the 8 MiB object limit.');
  process.exitCode = 2;
}
