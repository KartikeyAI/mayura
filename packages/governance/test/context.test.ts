import { createHmac } from 'node:crypto';
import { afterEach, expect, it } from 'vitest';
import { serverIdentity } from 'mayura/auth';
import { createRbacAuthorizer } from 'mayura/authz';
import { buildEvidenceBundle, createGovernanceRecorder, verifyEvidenceBundle, type GovernanceContext,
  type GovernanceOptions } from 'mayura/governance';
import { createSqliteStore } from 'mayura/storage-sqlite';
import type { RunRecording } from 'mayura/runtime';

const scope = {principalId:'subject',projectId:'project'};
const storeForTest = () => createSqliteStore({filename:':memory:'});
let store:ReturnType<typeof storeForTest>;
const start = '2026-09-01T00:00:00.000Z', middle = '2026-11-01T00:00:00.000Z', end = '2027-01-01T00:00:00.000Z';
const period = {framework:'iso-42001',period:'2026-Q4'} as const;
async function setup():Promise<GovernanceOptions> {
  store = storeForTest();
  await store.initialize();
  return {store,scope,authority:{actorId:'operator',scope,allow:['governance:capture','governance:read','governance:export']},
    now:()=> '2027-02-01T00:00:00.000Z',keyVersion:'one',
    pseudonymize:value=>createHmac('sha256','synthetic').update(value).digest('hex'),
    sources:[{instance:'registry',type:'registry',start}]};
}
afterEach(async()=>{ await store.close(); });
const first:GovernanceContext = {kind:'policy',policy:'SECRET',change:'change1',version:'one',approval:'ok',source:'local',
  until:middle,artifactDigest:'a'.repeat(64)};
const inventory:GovernanceContext = {kind:'inventory',agent:'refunds',revision:'v1',purpose:'payments',team:null,environment:'ci',
  deployment:'SENTINEL-revision',tools:['issue'],provider:'local',model:'scripted',modelVersion:null,policies:['SECRET'],state:'active'};

it('reconstructs effective context without counting earlier changes or a later rollback', async()=>{
  const c = await setup();
  const r = createGovernanceRecorder(c);
  await r.context('registry','first',start,first);
  await r.context('registry','first',start,first);
  await expect(r.context('registry','first',start,{...first,approval:'other'})).rejects.toMatchObject({code:'CONFLICT'});
  await expect(r.context('registry','overlap',start,{...first,change:'conflict'})).rejects.toMatchObject({code:'CONFLICT'});
  await r.context('registry','second',middle,{...first,version:'two',change:'change2',until:end});
  await r.context('registry','initial',start,inventory);
  await r.context('registry','observed','2026-10-02T00:00:00.000Z',{kind:'model',agent:'refunds',requested:'scripted',
    actual:'fallback',provider:'other',version:null,fallback:true});
  await r.context('registry','retire',middle,{...inventory,revision:'v2',state:'retired'});
  const before = buildEvidenceBundle(await r.snapshot(),period);
  await r.context('registry','rollback',end,{...first,change:'change3',until:null});
  const after = buildEvidenceBundle(await createGovernanceRecorder(c).snapshot(),period);
  expect(after['policies.ndjson']).toEqual(before['policies.ndjson']);
  expect(after['events.ndjson']).toEqual(before['events.ndjson']);
  expect(after['policies.ndjson'].trim().split('\n')).toHaveLength(2);
  expect(after['policies.ndjson']).toContain('"context":true');
  const index = JSON.parse(after['inventory.json']);
  expect(index.prior).toHaveLength(1);
  expect(index.latest).toEqual([index.changes[0].id]);
  expect(index.uses[0].data.fallback).toBe(true);
  for (const reason of ['model_drift','missing_owner','unknown_version']) expect(after['gaps.json']).toContain(reason);
  expect(verifyEvidenceBundle(after)).toMatchObject({valid:true,status:'partial',events:3});
  expect(JSON.stringify(after)).not.toMatch(/SECRET|SENTINEL/);
  const concurrent = await Promise.allSettled(['v3','v4'].map(revision=>r.context('registry',revision,end,{...inventory,revision})));
  expect(concurrent.filter(a=>a.status==='fulfilled')).toHaveLength(1);
});

it('uses the existing verified identity boundary and separate RBAC decisions for scoped review and export',async()=>{
  const c = await setup();
  const reviewers = ['reviewer','exporter'].map(id=>serverIdentity({principalId:id,projectId:'project',agentIds:['refunds'],
    capabilities:['workflows:read']},{credentialExpiresAtMs:Date.now()+60000})!);
  const rbac = createRbacAuthorizer({permissions:{allow:['authz:evaluate']},policy:{version:'v1',
    roles:reviewers.map((user,i)=>({id:user.scope.principalId,rules:[{id:'rule'+i,effect:'allow',
      actions:i ? ['governance:read','governance:export']:['governance:read'],resource:{kind:'server',id:'evidence'}}]})),
    bindings:reviewers.map(user=>({subject:user.scope,roles:[user.scope.principalId]}))}});
  // The verified operator owns its RBAC resource. Only this reviewed project/subject is delegated.
  async function session(user:typeof reviewers[number],target:typeof scope) {
    if (target.projectId !== user.scope.projectId || target.principalId !== scope.principalId || user.expiresAtMs! <= Date.now()) throw Error('denied');
    const allow = [];
    for (const action of ['governance:read','governance:export']) {
      if ((await rbac.authorize(user.scope,action,{kind:'server',id:'evidence',scope:user.scope})).effect==='allow') allow.push(action);
    }
    return createGovernanceRecorder({...c,authority:{scope:target,actorId:user.scope.principalId,allow}});
  }
  try {
    const reader = await session(reviewers[0]!,scope);
    expect(await reader.inspect()).toEqual([]);
    await expect(reader.snapshot()).rejects.toMatchObject({code:'PERMISSION_DENIED'});
    await expect(reader.declare('registry','fake',start,{kind:'deployment',data:{revision:'0'.repeat(64),approval:'0'.repeat(64),environment:'production'}})).rejects.toThrow();
    const exporter = await session(reviewers[1]!,scope);
    expect((await exporter.snapshot()).exporter).toMatch(/^[a-f0-9]{64}$/);
    await expect(session(reviewers[1]!,{...scope,projectId:'other'})).rejects.toThrow('denied');
  } finally { rbac.close(); }
});

it('binds reused call IDs to each run, distinguishes scope, and never exports the operational body',async()=>{
  const c = await setup();
  const sources = [{type:'recording' as const,runId:'parent',instance:'one',start}];
  const other = {...scope,principalId:'other'};
  const a = createGovernanceRecorder({...c,sources});
  const b = createGovernanceRecorder({...c,sources,scope:other,authority:{...c.authority,scope:other}});
  const row:RunRecording = {runId:'parent',scope,binding:{token:'SENTINEL'},messages:[],approvals:[],
    outcome:{status:'succeeded',output:'SENTINEL',evidence:['parent','child'].map(runId=>({runId,
      receipt:{callId:'same',toolId:'SENTINEL',execution:'succeeded',disclosure:'withheld'}}))}};
  await a.recording('one',row,middle);
  expect(await b.inspect()).toEqual([]);
  await expect(b.recording('one',row,middle)).rejects.toThrow();
  await b.recording('one',{...row,scope:other},middle);
  const left = await a.inspect(), right = await b.inspect();
  expect(new Set(left.filter(e=>e.kind==='receipt').map(e=>e.run)).size).toBe(2);
  expect(right.some(e=>left.some(l=>l.run===e.run || l.id===e.id))).toBe(false);
  expect(JSON.stringify([left,right])).not.toContain('SENTINEL');
  expect(verifyEvidenceBundle(buildEvidenceBundle(await a.snapshot(),period))).toMatchObject({status:'partial',events:1});
});
