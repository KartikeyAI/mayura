import { execFileSync, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect,it } from 'vitest';
import { governanceFiles } from '../../cli/src/governance.js';

const bin = 'packages/cli/dist/bin.js';
const cli = (...args:string[]) => spawnSync(process.execPath,[bin,'governance',...args],{encoding:'utf8',timeout:15000});
it('runs the starter, recovers, exports through the executable and rejects tampered, ambiguous and unsafe input',async()=>{
  const root = await mkdtemp(join(tmpdir(),'mayura-governance-'));
  try {
    const demo = join(root,'run'), out = join(root,'bundle'), input = join(demo,'snapshot.json');
    const log = execFileSync(process.execPath,['examples/governed-refund.mjs',demo],{encoding:'utf8',timeout:25000});
    expect(log).not.toContain('SENTINEL');
    expect(JSON.parse(log)).toMatchObject({payments:1,replayPayments:0,coverage:'partial'});
    const {period} = JSON.parse(log);
    const args = ['export','--input',input,'--framework','iso-42001','--period',period,'--output',out];
    expect(cli('--help').stdout).toContain('governance verify');
    const exported = cli(...args);
    expect(exported.status).toBe(0);
    expect(JSON.parse(exported.stdout)).toMatchObject({valid:true,status:'partial'});
    expect(cli(...args).status).toBe(1);
    expect(cli(...args,'--period',period).status).toBe(1);
    expect(cli('verify','--input',out,'--fail-on-partial').status).toBe(2);
    for (const file of await readdir(out)) expect(await readFile(join(out,file),'utf8')).not.toContain('SENTINEL');
    const summary = await readFile(join(out,'summary.md'),'utf8');
    for (const line of (await readFile('packages/governance/test/synthetic-summary.txt','utf8')).trim().split(/\r?\n/)) expect(summary).toContain(line);
    await writeFile(join(out,'summary.md'),'SENTINEL');
    const changed = cli('verify','--input',out);
    expect(changed.status).toBe(1);
    expect(changed.stdout+changed.stderr).not.toContain('SENTINEL');
    const bad = join(root,'bad.json');
    await writeFile(bad,'{"token":"SENTINEL"}');
    const attempt = cli('export','--input',bad,'--framework','iso-42001','--period',period,'--output',join(root,'invalid'));
    expect(attempt.status).toBe(1);
    expect(attempt.stdout+attempt.stderr).not.toContain('SENTINEL');
    const link = join(root,'linked');
    await symlink(demo,link,'junction');
    expect(cli('export','--input',join(link,'snapshot.json'),'--framework','iso-42001','--period',period,'--output',join(root,'invalid')).status).toBe(1);
    expect(cli('verify','--input',out+'/../bundle').status).toBe(1);
    expect(cli('verify','--input','https://example.invalid/').status).toBe(1);
    expect(cli('verify','--input',out,'--role','admin').status).toBe(1);
    expect(await governanceFiles('export',input,join(root,'invalid'),'iso-42001',period,AbortSignal.abort())).toMatchObject({valid:false});
    await mkdir(join(root,'reserved'));
    expect(await readdir(root)).not.toContain('invalid');
    expect((await readdir(root)).filter(k=>k.startsWith('.governance-'))).toEqual([]);
  } finally { await rm(root,{recursive:true,force:true}); }
},60000);
