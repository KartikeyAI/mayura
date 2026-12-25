import { createHmac, randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createSqliteStore } from 'mayura/storage-sqlite';
import { buildEvidenceBundle, createGovernanceRecorder, verifyEvidenceBundle, type GovernanceOptions,
  type GovernanceSource } from 'mayura/governance';
import type { AggregateStore, StoredEvent } from 'mayura/storage-contracts';
import { sha256Hex } from 'mayura/core/host';
import { workflowHashMaterial } from 'mayura/storage-contracts';
import { createWorkflowHookRelay } from 'mayura/workflows';
import { createAuthorizer, type AuthorizationAuditEvent, type RunEvent } from 'mayura/core';

const start = '2026-10-01T00:00:00.000Z', end = '2027-01-01T00:00:00.000Z';
const period = {framework:'iso-42001',period:'2026-Q4'} as const;
const scope = {principalId:'SECRET-person',projectId:'SECRET-project'};
const grants = ['governance:read','governance:export','governance:capture','authz:audit'];
const definition = 'f'.repeat(64);
const lifecycle:GovernanceSource = {instance:'work',type:'lifecycle',runId:'secretRun',start};
export const config = (store:AggregateStore,sources:GovernanceSource[]=[lifecycle]):GovernanceOptions => ({
  store,lifecycleStore:store,sources,scope,keyVersion:'one',authority:{scope,actorId:'SECRET-operator',allow:grants},
  now:()=>end,pseudonymize:v=>createHmac('sha256','synthetic').update(v).digest('hex')
});
const audit:AuthorizationAuditEvent = {type:'authorization.decision',id:randomUUID(),timestamp:start,durationMs:1,
  request:{subject:scope,action:'read',resource:{kind:'tool',scope,id:'SECRET-tool'}},
  decision:{effect:'deny',reason:'unavailable',ruleId:null,policyVersion:'SECRET-version'}};
const auth:GovernanceSource = {type:'authorization',instance:'audit',start};
const signal = new AbortController().signal;
const family = sha256Hex(workflowHashMaterial('mayura:scope:v1',scope));
const identity = {id:'secretRun',scope:family};
const state = {format:5,definition};
function fixture(n:number,createdAt=start):StoredEvent {
  return {sequence:n,createdAt,type:'lifecycle.run.waiting',data:{secret:'SECRET-text'}};
}
async function local(work:(store:AggregateStore)=>Promise<void>) {
  const store = createSqliteStore({filename:':memory:'});
  await store.initialize();
  try { await work(store); } finally { await store.close(); }
}
describe('scoped governance',()=>{
  it('compares full projected facts but ignores recapture time and isolates the tenant and actor',()=>local(async store=>{
    const c = config(store,[auth]);
    const sink = createGovernanceRecorder(c).auditSink('audit');
    await Promise.all([sink(audit,{signal}),sink(audit,{signal})]);
    const later = createGovernanceRecorder({...c,now:()=> '2027-02-01T00:00:00.000Z'});
    await later.auditSink('audit')(audit,{signal});
    await expect(later.auditSink('audit')({...audit,decision:{...audit.decision,ruleId:'changed'}},{signal})).rejects.toMatchObject({code:'CONFLICT'});
    const events = await later.inspect();
    expect(events).toHaveLength(1);
    expect(events[0]?.data).toMatchObject({reason:'unavailable',rule:null});
    expect(JSON.stringify(events)).not.toContain('SECRET');
    const other = {...scope,projectId:'other'};
    expect(()=>createGovernanceRecorder({...c,scope:other})).toThrow();
    const b = createGovernanceRecorder({...c,scope:other,authority:{...c.authority,scope:other}});
    await expect(b.auditSink('audit')(audit,{signal})).rejects.toThrow();
    expect(await b.inspect()).toEqual([]);
    const reader = createGovernanceRecorder({...c,authority:{...c.authority,allow:['governance:read']}});
    expect(await reader.inspect()).toEqual(events);
    await expect(reader.snapshot()).rejects.toMatchObject({code:'PERMISSION_DENIED'});
    expect(()=>reader.auditSink('audit')).toThrow();
    expect(()=>createGovernanceRecorder({...c,authority:{...c.authority,allow:['governance:capture']}}).auditSink('audit')).toThrow();
    await expect(sink(audit,{signal:AbortSignal.abort()})).rejects.toMatchObject({code:'CANCELLED'});
  }));
  it('rejects accessors, scope confusion, unregistered runs and forged payload fields before storage',()=>local(async store=>{
    const rec = createGovernanceRecorder(config(store,[auth]));
    let reads = 0;
    const fake = {...audit,get request(){ reads++; return audit.request; }};
    await expect(rec.auditSink('audit')(fake,{signal})).rejects.toThrow();
    expect(reads).toBe(0);
    expect(()=>rec.auditSink('fake')).toThrow();
    await expect(rec.auditSink('audit')({...audit,request:null},{signal})).rejects.toThrow();
    await expect(rec.auditSink('audit')({...audit,extra:'SECRET'} as AuthorizationAuditEvent,{signal})).rejects.toThrow();
    expect(await rec.inspect()).toEqual([]);
    const snapshot = await rec.snapshot();
    for (const bad of [{...snapshot,schema:2},{...snapshot,token:'SECRET'},Object.create(snapshot),
      {...snapshot,get events(){reads++;return []; }},JSON.parse('{"__proto__":{}}')]) {
      expect(()=>buildEvidenceBundle(bad,period)).toThrow();
    }
    expect(reads).toBe(0);
  }));
  it.each([0,1000,1001])('captures %i ordered events against a frozen bound, exactly once',async size=>local(async store=>{
    const c = config(store);
    const adapter = {...store,read:async()=>({...identity,version:size,idempotencyKey:'demo',definitionHash:definition,state}),
      events:async (_s:string,_i:string,after=0)=>Array.from({length:Math.min(1000,size-after)},(_,n)=>fixture(n+after+1))};
    const r = createGovernanceRecorder({...c,lifecycleStore:adapter});
    await Promise.all([r.collect(),r.collect()]);
    const frozen = await r.snapshot();
    expect(frozen.events).toHaveLength(size);
    expect(frozen.sources[0]?.cursor).toBe(size);
    const bundle = buildEvidenceBundle(frozen,period);
    expect(verifyEvidenceBundle(bundle)).toEqual({status:'valid',valid:true,gaps:0,events:size});
    expect(JSON.stringify(bundle)).not.toContain('SECRET');
    expect(bundle).toEqual(buildEvidenceBundle(frozen,period));
    expect(()=>buildEvidenceBundle({...frozen,events:[{...frozen.events[0],scope:'1'.repeat(64)}]},period)).toThrow();
    if (size===0) {
      expect(bundle['events.ndjson']).toBe('');
      expect(JSON.parse(bundle['controls.json']).associations.map((a:{status:string})=>a.status)).toEqual(Array(5).fill('missing'));
    }
  }),30000);
  it('refuses out-of-order input, resumes after failed writes, and observes late arrivals without changing old exports',()=>local(async store=>{
    const c = config(store);
    await store.create({...identity,idempotencyKey:'fixture',state,definitionHash:definition,events:[fixture(1)]});
    const wrong = createGovernanceRecorder({...c,lifecycleStore:{...store,events:async()=>[fixture(2)]}});
    await wrong.collect();
    expect((await wrong.snapshot()).sources[0]?.issues).toContain('missing_history');
    const r = createGovernanceRecorder({...c,store:{...store,update:async()=>{throw new Error('SECRET');}}});
    await expect(r.collect()).rejects.toThrow(/^Governance operation failed/);
    expect((await r.snapshot()).sources[0]?.cursor).toBe(0);
    const adapter = {...store,events:async (_s:string,_i:string,n=0)=>[fixture(n+1)]};
    const next = createGovernanceRecorder({...c,lifecycleStore:adapter});
    await next.collect();
    const before = await next.snapshot();
    await store.update({...identity,state,expectedVersion:1,events:[fixture(2)]});
    await expect(createGovernanceRecorder({...c,lifecycleStore:{...store,events:async()=>[fixture(1)]}}).collect()).rejects.toThrow();
    await next.collect();
    expect((await next.snapshot()).events).toHaveLength(2);
    expect(before.events).toHaveLength(1);
    await expect(next.collect(AbortSignal.abort())).rejects.toMatchObject({code:'CANCELLED'});
  }));
  it('keeps UTC boundaries, expiry, missing outcome, unsupported events and relay stages distinct',()=>local(async store=>{
    const c = config(store,[lifecycle,{instance:'relay',start,type:'relay',runId:'secretRun'}]);
    const rows = [fixture(1,'2026-09-30T23:59:59.999Z'),
      {...fixture(2),type:'lifecycle.approval.expired',data:{nodeId:'SECRET'}},
      {...fixture(3),type:'lifecycle.step.completed',data:{nodeId:'SECRET'}},
      {...fixture(4),type:'future.event'},fixture(5,end)];
    const r = createGovernanceRecorder({...c,lifecycleStore:{read:async()=>({...identity,version:5,idempotencyKey:'fixture',state,definitionHash:definition}),events:async()=>rows}});
    await r.collect();
    for (const stage of ['onError','onFinally','onFinally']) await r.relay('relay',{stage,runId:'secretRun',sequence:3,eventId:'relay:3:'+stage});
    const s = await r.snapshot();
    expect(s.events.filter(e=>e.kind==='relay')).toHaveLength(2);
    const bundle = buildEvidenceBundle(s,period);
    expect(verifyEvidenceBundle(bundle)).toMatchObject({status:'partial',events:3});
    expect(bundle['events.ndjson']).not.toContain('rejected');
    expect(bundle['gaps.json']).toContain('missing_outcome');
    expect(bundle['gaps.json']).toContain('unsupported');
    for (const key of Object.keys(bundle)) {
      expect(verifyEvidenceBundle({...bundle,[key]:'X'}).valid).toBe(false);
      const missing:Record<string,string> = {...bundle}; delete missing[key];
      expect(verifyEvidenceBundle(missing).valid).toBe(false);
    }
    expect(verifyEvidenceBundle({...bundle,other:''}).valid).toBe(false);
    expect(()=>buildEvidenceBundle(s,{...period,period:'2026-Q5'})).toThrow();
  }));
  it('distinguishes absent sources, separate test evidence and explicit deployment decisions',()=>local(async store=>{
    const r = createGovernanceRecorder(config(store,[{type:'operator',start,instance:'release'},lifecycle]));
    const missing = buildEvidenceBundle(await r.snapshot(),period);
    expect(missing['gaps.json']).toContain('missing_source');
    expect(missing['tests.json']).toContain('unavailable');
    const revision = 'c'.repeat(64);
    await r.declare('release','test',start,{kind:'test',data:{revision,environment:'ci',suite:revision,result:'failed',synthetic:true}});
    await r.declare('release','ship',start,{kind:'deployment',data:{revision,environment:'production',approval:revision}});
    const out = buildEvidenceBundle(await r.snapshot(),period);
    expect(JSON.parse(out['tests.json']).synthetic).toHaveLength(1);
    expect(verifyEvidenceBundle(out)).toMatchObject({events:2,status:'partial'});
    expect(JSON.stringify(out)).not.toContain('SECRET');
  }));
});
it('keeps loss counters attached to one authorizer window without fabricating decisions',()=>local(async store=>{
  const owner = createGovernanceRecorder(config(store,[auth]));
  const zero = {produced:0,delivered:0,failed:0,timedOut:0,dropped:0,cancelled:0,inFlight:0};
  const at = '2026-11-15T00:00:00.000Z';
  await owner.delivery('audit',{start,end:at,baseline:null,current:{...zero,produced:4,dropped:2,timedOut:2}});
  // A restart between otherwise monotone windows is a reset as well.
  await owner.delivery('audit',{start:at,end,baseline:zero,current:zero});
  await owner.loss('audit','observer-A','observer_loss');
  const events = await owner.inspect();
  expect(events.filter(e=>e.kind==='authorization')).toHaveLength(0);
  const bundle = buildEvidenceBundle(await owner.snapshot(),period);
  for (const reason of ['delivery_loss','unknown_baseline','reset','observer_loss']) expect(bundle['gaps.json']).toContain(reason);
  expect(verifyEvidenceBundle(bundle)).toMatchObject({valid:true,status:'partial',events:1});
}));

it('rejects missing reviewer and oversized facts before persisting and does not leak driver errors',()=>local(async store=>{
  const c = config(store);
  const read = async()=>({...identity,version:1,idempotencyKey:'fixture',definitionHash:definition,state});
  let writes = 0;
  const observed = {...store,create:async (command:Parameters<AggregateStore['create']>[0])=>{
    writes++;
    return store.create(command);
  }};
  for (const data of [{nodeId:'issue'},{nodeId:'issue',humanId:'x'.repeat(70001)}]) {
    const r = createGovernanceRecorder({...c,store:observed,lifecycleStore:{read,events:async()=>[
      {...fixture(1),type:'lifecycle.approval.resolved',data}
    ]}});
    await expect(r.collect()).rejects.toThrow('Governance operation failed');
  }
  expect(writes).toBe(0);
  const broken = createGovernanceRecorder({...c,lifecycleStore:{...store,read:async()=>{throw Error('SECRET');}}});
  await expect(broken.collect()).rejects.toThrow(/^Governance operation failed/);
  expect(writes).toBe(0);
}));

it('scans every governance write for unsafe fields and distinguishes an empty stream from unavailable history',()=>local(async store=>{
  const writes:unknown[] = [];
  const monitored = {...store,
    create:(value:Parameters<AggregateStore['create']>[0])=>{writes.push(value);return store.create(value);},
    update:(value:Parameters<AggregateStore['update']>[0])=>{writes.push(value);return store.update(value);}};
  const r = createGovernanceRecorder(config(monitored,[auth]));
  expect((await r.snapshot()).sources[0]?.issues).toContain('missing_source');
  await r.auditSink('audit')(audit,{signal});
  const snapshot = await r.snapshot();
  expect(snapshot.sources[0]?.issues).not.toContain('missing_source');
  expect(JSON.stringify([...writes,snapshot])).not.toContain('SECRET');
  const frozen = buildEvidenceBundle(snapshot,period);
  expect(frozen['gaps.json']).toContain('unknown_policy');
  const altered = frozen['summary.md']+'Forged\n';
  const manifest = JSON.parse(frozen['manifest.json']);
  manifest.files['summary.md'] = {bytes:Buffer.byteLength(altered),sha256:sha256Hex(altered)};
  expect(verifyEvidenceBundle({...frozen,'summary.md':altered,'manifest.json':JSON.stringify(manifest)+'\n'})).toEqual({status:'invalid',valid:false});
}));

it('captures real authorization failures at the precision of the core audit contract',()=>local(async store=>{
  const capture = createGovernanceRecorder({...config(store,[auth]),now:()=>new Date().toISOString()});
  const policy = createAuthorizer({
    permissions:{allow:['authz:evaluate','authz:audit']},limits:{timeoutMs:20},
    audit:{sink:capture.auditSink('audit'),timeoutMs:10000},
    policy:{version:'v1',authorize:({action},{signal})=>{
      if (action === 'read') throw Error('SECRET');
      return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('SECRET')),{once:true}));
    }}
  });
  try {
    const resource = {kind:'tool' as const,id:'demo',scope};
    await policy.authorize(scope,'read',resource);
    await policy.authorize(scope,'execute',resource);
    await policy.authorize(scope,'list',resource,{signal:AbortSignal.abort()});
    await policy.authorize(scope,'',resource);
    await policy.flushAudit();
    // Null requests have no trustworthy scope. Count the failed delivery without inventing a denial.
    expect(policy.auditSnapshot()).toMatchObject({produced:4,failed:1,delivered:3});
    const facts = await capture.inspect();
    expect(facts.filter(e=>e.kind==='authorization').map(e=>e.data.reason).sort())
      .toEqual(['cancelled','unavailable','unavailable']);
    expect(JSON.stringify(facts)).not.toContain('SECRET');
  } finally { policy.close(); }
}));

it('deduplicates real retries by hook stage while leaving the lifecycle log separate',()=>local(async store=>{
  const capture = createGovernanceRecorder(config(store,[{instance:'hooks',type:'relay',runId:'refund',start}]));
  let crash = true;
  const relay = createWorkflowHookRelay({store,scope,relayId:'history',source:{events:async (_id,after)=>after ? [] :
    [{...fixture(1),type:'lifecycle.run.completed',data:{status:'succeeded'}}]},hooks:{
    afterExecution:event=>capture.relay('hooks',event),
    onFinally:async event=>{
      await capture.relay('hooks',event);
      if (crash) { crash = false; throw Error('SECRET'); }
    }
  }});
  expect((await relay.deliver('refund')).failure?.stage).toBe('onFinally');
  expect((await relay.deliver('refund')).sequence).toBe(1);
  const facts = await capture.inspect();
  expect(facts.filter(e=>e.kind==='relay').map(e=>e.data.stage)).toEqual(['afterExecution','onFinally']);
  expect(facts.every(e=>e.provenance==='observation')).toBe(true);
}));

it('retains runtime tool status separately from execution, disclosure and approval',()=>local(async store=>{
  const runId = 'run1';
  const rows: RunEvent[] = [];
  const append = (type:RunEvent['type'],metadata:RunEvent['metadata'])=>{
    rows.push({runId,sequence:rows.length+1,timestamp:start,type,metadata});
  };
  const ids = {toolId:'SECRET',callId:'request'};
  append('approval.requested',{...ids,digest:definition,expiresAtMs:1234});
  append('approval.resolved',{...ids,decision:'approved',actorId:'SECRET'});
  append('tool.completed',{...ids,status:'blocked',execution:'succeeded',disclosure:'withheld'});
  append('tool.completed',{...ids,callId:'two',status:'failed',execution:'failed',disclosure:'withheld'});
  append('tool.completed',{...ids,callId:'three',status:'blocked',execution:'not_started',disclosure:'withheld'});
  append('tool.completed',{...ids,callId:'four',status:'succeeded',execution:'succeeded',disclosure:'released'});
  append('tool.completed',{...ids,callId:'legacy',status:'succeeded'});
  append('approval.resolved',{...ids,callId:'expired',decision:'expired'});
  append('run.completed',{status:'outcome_unknown'});
  const runs = {read:async()=>({runId,lastSequence:rows.length,agentId:'fixture',replicaId:'local',cancelRequested:false,
    leaseExpiresAtMs:1,status:'outcome_unknown' as const,snapshot:{}}),events:async()=>rows};
  const c = createGovernanceRecorder({...config(store,[{instance:'run',type:'run',runId,start}]),runs});
  await c.collect();
  const s = await c.snapshot();
  expect(s.events[0]?.data).toMatchObject({approvalDigest:expect.stringMatching(/^[a-f0-9]{64}$/)});
  expect(s.events[2]?.data).toMatchObject({outcome:'blocked',execution:'succeeded',disclosure:'withheld'});
  expect(s.events.filter(e=>e.kind==='approval').map(e=>e.data.decision)).toEqual(['approved','expired']);
  const files = buildEvidenceBundle(s,period);
  expect(JSON.parse(files['manifest.json']).counts).toMatchObject({withheld:3,unknown:1});
  expect(files['gaps.json']).toContain('missing_outcome');
  expect(verifyEvidenceBundle(files)).toMatchObject({status:'partial',events:9});
  expect(JSON.stringify(files)).not.toContain('SECRET');
}));

it('never invokes an accessor while freezing source headers or reading projected pages',()=>local(async store=>{
  let reads = 0;
  const header = {...identity,version:1,idempotencyKey:'one',definitionHash:definition,state};
  const rows = [fixture(1)];
  Object.defineProperty(rows,'0',{get(){reads++;return fixture(1);}});
  for (const row of [header,{...header,get state(){reads++;return state;}}]) {
    const r = createGovernanceRecorder({...config(store),lifecycleStore:{read:async()=>row,events:async()=>rows}});
    await expect(r.collect()).rejects.toThrow('Governance operation failed');
    expect(await r.inspect()).toEqual([]);
  }
  expect(reads).toBe(0);
}));

it('keeps the higher source bound across clock skew and rejects a conflicting definition',()=>local(async store=>{
  const c = config(store);
  const later = '2027-01-02T00:00:00.000Z';
  const from = (version:number,now:string,digest=definition) => createGovernanceRecorder({...c,now:()=>now,
    lifecycleStore:{read:async()=>({...identity,version,idempotencyKey:'one',definitionHash:digest,state:{format:5,definition:digest}}),
      events:async (_s,_id,after=0)=>Array.from({length:version-after},(_,i)=>fixture(after+i+1))}});
  await from(1,later).collect();
  // A different collector's clock reads earlier but it sees a newer, append-only source.
  await from(2,end).collect();
  const reader = from(2,later);
  const saved = await reader.snapshot();
  expect(saved.sources[0]).toMatchObject({count:2,cursor:2,highWater:2,end});
  await expect(from(2,later,'1'.repeat(64)).collect()).rejects.toMatchObject({code:'CONFLICT'});
  expect(await reader.snapshot()).toEqual(saved);
  expect(()=>buildEvidenceBundle({...saved,sources:[{...saved.sources[0],count:1}]},period)).toThrow();
}));

it('reports compacted ranges outside the quarter without counting them as dated activity',()=>local(async store=>{
  const runId = 'compacted';
  const rows:RunEvent[] = [
    {runId,sequence:2,timestamp:'2026-09-30T23:59:59.999Z',type:'events.gap',metadata:{from:1,to:2}},
    {runId,sequence:3,timestamp:start,type:'model.started',metadata:{step:1,modelCall:1}},
    {runId,sequence:6,timestamp:end,type:'events.gap',metadata:{from:4,to:6}}
  ];
  const runs = {read:async()=>({runId,lastSequence:6,agentId:'fixture',replicaId:'local',cancelRequested:false,
    leaseExpiresAtMs:1,status:'running' as const,snapshot:{}}),events:async()=>rows};
  const r = createGovernanceRecorder({...config(store,[{type:'run',instance:'runtime',runId,start}]),runs});
  await r.collect();
  const frozen = await r.snapshot();
  const files = buildEvidenceBundle(frozen,period);
  expect(verifyEvidenceBundle(files)).toMatchObject({valid:true,status:'partial',events:1});
  expect(files['events.ndjson']).not.toContain('compaction');
  const gaps = JSON.parse(files['gaps.json']);
  expect(gaps.issues).toEqual(expect.arrayContaining([
    expect.objectContaining({reason:'compaction',from:1,to:2}),
    expect.objectContaining({reason:'compaction',from:4,to:6})
  ]));
  const manifest = JSON.parse(files['manifest.json']);
  manifest.provenance.sources[0].count = 4;
  expect(verifyEvidenceBundle({...files,'manifest.json':JSON.stringify(manifest)+'\n'}).valid).toBe(false);
}));

it('admits audit-loss writes and source handles only with the corresponding grants',()=>local(async store=>{
  let opened = 0;
  const c = config(store,[auth,{type:'code',instance:'phase',runId:definition,phaseId:'run',start}]);
  const options = {...c,codeStore:store,codeAudit:()=>{opened++;return {inspect:async()=>undefined};}};
  const reader = createGovernanceRecorder({...options,authority:{...c.authority,allow:['governance:read']}});
  await reader.inspect();
  await expect(reader.collect()).rejects.toMatchObject({code:'PERMISSION_DENIED'});
  expect(opened).toBe(0);
  const capturer = createGovernanceRecorder({...options,authority:{...c.authority,allow:['governance:capture']}});
  await expect(capturer.loss('audit','id','reset')).rejects.toMatchObject({code:'PERMISSION_DENIED'});
  await capturer.collect();
  expect(opened).toBe(1);
  expect(await reader.inspect()).toEqual([]);
}));

it('rejects invalid observation times before they can prevent future reads',()=>local(async store=>{
  const r = createGovernanceRecorder(config(store,[auth]));
  await expect(r.auditSink('audit')({...audit,timestamp:'2027-02-01T00:00:00.000Z'},{signal})).rejects.toThrow();
  await r.auditSink('audit')(audit,{signal});
  expect((await r.snapshot()).events).toHaveLength(1);
}));

it('resolves candidate versions at effective boundaries and reports ambiguity',()=>local(async store=>{
  const r = createGovernanceRecorder(config(store,[auth,{instance:'registry',type:'registry',start}]));
  const at = '2026-11-01T00:00:00.000Z';
  const policy = {kind:'policy',policy:'alpha',version:audit.decision.policyVersion,approval:null,
    change:'first',source:'store',artifactDigest:null,until:at} as const;
  await r.context('registry','a',start,policy);
  await r.context('registry','b',at,{...policy,change:'second',until:null});
  await r.auditSink('audit')({...audit,timestamp:at},{signal});
  const before = buildEvidenceBundle(await r.snapshot(),period);
  expect(before['gaps.json']).not.toContain('unknown_policy');
  await r.context('registry','c',start,{...policy,policy:'beta',change:'third',until:null});
  const after = buildEvidenceBundle(await r.snapshot(),period);
  expect(after['gaps.json']).toContain('unknown_policy');
  expect(verifyEvidenceBundle(after).valid).toBe(true);
}));
