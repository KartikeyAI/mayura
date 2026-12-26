import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

function checkout(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'mayura-history-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-c', 'user.email=fixture@example.invalid', '-c', 'user.name=Fixture',
    '-c', 'commit.gpgSign=false', ...args], { cwd, stdio: 'pipe', encoding: 'utf8' }).trim();
  git('init', '--quiet');
  mkdirSync(join(cwd, 'scripts'));
  copyFileSync(new URL('secret-scan.mjs', import.meta.url), join(cwd, 'scripts/secret-scan.mjs'));
  const commit = (message = 'fixture') => {
    git('add', '.');
    git('commit', '-qm', message);
  };
  const scan = (args = ['--history'], ci = '') => spawnSync(process.execPath, ['scripts/secret-scan.mjs', ...args],
    { cwd, encoding: 'utf8', env: { ...process.env, CI: ci } });
  return { cwd, git, commit, scan };
}

const sample = 'ghp_' + 'X'.repeat(36);

test('scans deleted blobs, binary data and commit messages without revealing values', t => {
  const { cwd, commit, scan } = checkout(t);
  const file = join(cwd, 'binary.dat');
  writeFileSync(file, '\0 ' + sample);
  commit(sample);
  rmSync(file);
  commit();
  assert.equal(scan([]).status, 0);
  const local = scan();
  assert.equal(local.status, 1);
  assert.equal(JSON.parse(local.stderr).count, 2);
  assert.ok(!local.stderr.includes(sample));
  const ci = scan(['--history'], 'true');
  assert.equal(ci.status, 1);
  assert.equal(JSON.parse(ci.stderr).findings, undefined);
});

test('requires complete history and rejects unrecognized arguments', t => {
  const { cwd, git, commit, scan } = checkout(t);
  commit();
  assert.equal(scan().status, 0);
  assert.equal(scan(['--histroy']).status, 2);
  writeFileSync(join(cwd, '.git', 'shallow'), git('rev-parse', 'HEAD') + '\n');
  assert.equal(scan().status, 2);
});

test('the fixture path alone cannot exempt replacement key material', t => {
  const { cwd, commit, scan } = checkout(t);
  const directory = join(cwd, 'packages/server-node/test/fixtures');
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'test-only-localhost.key'), '-----BEGIN ' + 'PRIVATE KEY-----\n');
  commit();
  assert.equal(scan([]).status, 1);
  assert.equal(scan().status, 1);
});
