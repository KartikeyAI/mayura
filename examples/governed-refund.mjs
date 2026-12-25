// Run with Node 24 after pnpm build. Everything, including the payment gateway, is local.
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Budget, createAuthorizer } from 'mayura/core';
import { defineTool, z } from 'mayura';
import { invokeTool } from 'mayura/tools';
import { createWorkflowLifecycleRuntime } from 'mayura/workflows/lifecycle';
import { createSqliteStore } from 'mayura/storage-sqlite';
import { createAggregateRunRecords } from 'mayura/storage-contracts';
import { createRuntime, defineAgent } from 'mayura/runtime';
import { scriptedModel } from 'mayura/testing';
import { createGovernanceRecorder, buildEvidenceBundle, verifyEvidenceBundle } from 'mayura/governance';
import { refundWorkflows, simulatedPayments, simulatedNotifier } from '../packages/cli/starters/approval-workflow/src/workflow.ts';

const dir = process.argv[2] ?? 'governance-demo';
await mkdir(dir,{mode:0o700});
const filename = join(dir,'synthetic.sqlite');
const scope = {principalId:'SENTINEL-customer',projectId:'SENTINEL-project'};
const secret = randomBytes(32);
const pseudonymize = input=>createHmac('sha256',secret).update(input).digest('hex');
const fakeClock = Date.now();
const start = new Date(fakeClock).toISOString();
const period = start.slice(0,4)+'-Q'+(1+Math.floor((Number(start.slice(5,7))-1)/3));
const sources = [{type:'authorization',instance:'refund-policy',start},{type:'registry',instance:'registry',start}];
// These are separate, trusted host sessions. No grants are read from the request or CLI.
const capture = {scope,actorId:'SENTINEL-collector',allow:['governance:capture','authz:audit']};
const exporter = {scope,actorId:'SENTINEL-exporter',allow:['governance:read','governance:export']};
const options = (store,authority=capture) => ({scope,authority,sources,store,
  lifecycleStore:store,runs:createAggregateRunRecords(store,{maxEvents:16}),pseudonymize,keyVersion:'demo'});
let store = createSqliteStore({filename});
let payments = 0;
try {
  await store.initialize();
  const collector = createGovernanceRecorder(options(store));
  await collector.context('registry','policy-v1',start,{
    kind:'policy',policy:'refund',change:'demo-introduction',source:'fixture',version:'refund-v1',
    approval:null,artifactDigest:null,until:null
  });
  const auth = createAuthorizer({
    policy:{version:'refund-v1',authorize:({action})=>action === 'delete'
      ? {effect:'deny',reason:'explicit_deny',policyVersion:'refund-v1',ruleId:'no-delete'}
      : {effect:'allow',reason:'allowed',policyVersion:'refund-v1',ruleId:'local'}},
    permissions:{allow:['authz:evaluate','authz:audit']},
    audit:{sink:collector.auditSink('refund-policy'),maxConcurrent:1,timeoutMs:10000}
  });
  const baseline = auth.auditSnapshot();
  // Deliberately overfill a dedicated, single-scope sink. None of these checks dispatches an effect.
  await Promise.all(Array.from({length:12},()=>auth.authorize(scope,'inspect',{kind:'tool',id:'unused',scope})));
  await auth.flushAudit();
  assert.ok(auth.auditSnapshot().dropped);
  await auth.authorize(scope,'delete',{kind:'tool',id:'unused',scope});
  await auth.flushAudit();
  const workflows = refundWorkflows({payments:{refund:async value=>{ payments++; return simulatedPayments.refund(value); }},
    notifier:simulatedNotifier,refundLimitCents:5000});
  const definitions = workflows.definitions.map(({version,digest})=>({version,digest}));
  const input = {refundId:'rf-demo',customerId:'SENTINEL-customer',orderId:'ord-1001',amountCents:1500,
    currency:'USD',reason:'SENTINEL-private',category:'other',riskTier:'low',summary:'SENTINEL-notes'};
  for (const scenario of ['business','capability','approved']) {
    const engine = createWorkflowLifecycleRuntime({store,scope,authorization:auth,policyVersion:'1',
      permissions:{allow:workflows.permissions.filter(p=>scenario !== 'capability' || p !== 'payments:refund')},
      now:()=>fakeClock,maxCostMicros:0,verifyHuman:async credential=>{
        assert.equal(credential,'fixture');
        return {id:'SENTINEL-reviewer',projectId:scope.projectId,canApprove:true};
      }});
    try {
      const {id} = await engine.submit(workflows.v1,{input:{...input,refundId:scenario,
        amountCents:scenario === 'business' ? 5500 : 1500},idempotencyKey:scenario});
      sources.push({instance:scenario,type:'lifecycle',runId:id,definitions,start});
      const first = await engine.runUntilSettled(workflows.v1,id);
      assert.equal(payments,0);
      if (scenario !== 'approved') {
        assert.equal(first.status,scenario === 'business' ? 'failed':'blocked');
        continue;
      }
      assert.equal(first.status,'waiting');
      await engine.pause(id);
      await engine.migrate(workflows.migrations[0],{id,actorId:'SENTINEL-operator',commandId:'migration'});
      await engine.resume(id);
      await engine.runUntilSettled(workflows.latest,id);
      const {digest} = await engine.approvalRequest(workflows.latest,id,'issue');
      await engine.approve({id,nodeId:'issue',digest,credential:'fixture'});
      assert.equal((await engine.runUntilSettled(workflows.latest,id)).status,'succeeded');
    } finally { engine.close(); }
  }
  assert.equal(payments,1);
  await auth.flushAudit();
  await collector.delivery('refund-policy',{start,end:new Date().toISOString(),baseline,current:auth.auditSnapshot()});
  auth.close();

  // A separate real runtime rejection. Compact this run using the existing server run-record adapter.
  const model = scriptedModel([{type:'tool_calls',calls:[{id:'call',toolId:'review',input:'SENTINEL'}],usage:{costMicros:0}},
    {type:'final',output:'declined',usage:{costMicros:0}}]);
  const tool = defineTool({id:'review',version:'1',description:'A separate fixture.',input:z.string(),output:z.string(),
    effects:'write',capabilities:[],approval:'required',execute:()=>assert.fail('Rejected call executed')});
  const runtime = createRuntime({profile:'ephemeral',permissions:{allow:['model:'+model.id,'tool:review','effect:write']}});
  const agent = defineAgent({id:'fixture',version:'1',instructions:'Review.',input:z.string(),output:z.string(),tools:[tool],model});
  await collector.context('registry','fixture-v1',start,{
    kind:'inventory',agent:'fixture',revision:'1',purpose:'payments',team:'demo-team',environment:'local',
    deployment:'demo',tools:['review'],provider:'local',model:model.id,modelVersion:null,policies:[],state:'active'
  });
  const run = runtime.submit(agent,{scope,input:'SENTINEL'});
  const rows = [];
  for await (const row of run.observe()) {
    rows.push(row);
    if (row.type === 'approval.requested') await runtime.approve(run,{callId:'call',digest:row.metadata.digest,
      actorId:'SENTINEL-reviewer',decision:'rejected',reason:'SENTINEL-private'});
  }
  await run.result();
  await runtime.close();
  assert.ok(rows.some(e=>e.type === 'approval.resolved'));
  const records = options(store).runs;
  const address = {owner:JSON.stringify(scope),key:'test',replicaId:'local'};
  const target = {...address,runId:run.id,leaseExpiresAtMs:fakeClock+60000,snapshot:{id:run.id,status:'running'}};
  await records.claim({...address,digest:'a'.repeat(64),nowMs:fakeClock});
  await records.start({...target,agentId:'fixture'});
  // A separate compacted fixture uses repeated metadata-only observations before its closing event.
  await records.update({...target,events:rows,outcome:{status:'succeeded'}});
  sources.push({instance:'runtime',type:'run',runId:run.id,start});
  const compact = {...target,runId:crypto.randomUUID(),key:'compact'};
  compact.snapshot = {id:compact.runId,status:'running'};
  await records.claim({...address,key:'compact',digest:'b'.repeat(64),nowMs:fakeClock});
  await records.start({...compact,agentId:'fixture'});
  const closing = rows.at(-1);
  const events = [...Array.from({length:20},(_,i)=>({runId:compact.runId,sequence:i+1,timestamp:start,
    type:'model.started',metadata:{step:i+1,modelCall:i+1}})),{...closing,runId:compact.runId,sequence:21}];
  await records.update({...compact,events,outcome:{status:'succeeded'}});
  sources.push({instance:'compact',type:'run',runId:compact.runId,start});

  // Real tool outcomes in unrelated runs. The later investigation is a synthetic operator declaration.
  const recordings = [];
  for (const id of ['withheld','uncertain']) {
    const operation = defineTool({id,version:'1',description:'Synthetic fixture.',input:z.string(),output:z.string(),
      effects:'write',capabilities:[],execute:value=>{if(id === 'uncertain') throw new Error('SENTINEL'); return value;}});
    let permits=0;
    const outcome = await invokeTool(operation,'SENTINEL',{runId:id,callId:'same',scope,signal:new AbortController().signal,
      permissions:{allow:['tool:'+id,'effect:write']},budget:new Budget(0,1),
      acquireCallback:async()=>{const index=++permits;return ()=>{if(index===2)throw new Error('SENTINEL');};}});
    assert.equal(outcome.receipt.execution,id === 'uncertain' ? 'unknown':'succeeded');
    assert.equal(outcome.receipt.disclosure,'withheld');
    sources.push({instance:id,type:'recording',runId:id,start});
    recordings.push({scope,runId:id,binding:{},messages:[],approvals:[],outcome});
  }
  const writer = createGovernanceRecorder(options(store));
  for (const record of recordings) await writer.recording(record.runId,record,new Date().toISOString());
  await writer.recording('uncertain',{...recordings[1],
    outcome:{status:'outcome_unknown',error:{code:'OUTCOME_UNKNOWN',message:'SENTINEL'}},
    reconciliation:{format:1,workerStopped:true,actorId:'SENTINEL-investigator',
    expectedVersion:1,expectedHolderId:'SENTINEL-worker',reviewDigest:'f'.repeat(64),
    effect:'failed',commandId:'close',evidenceRef:'investigation',reconciledAtMs:Date.now()}},null);
  let writes = 0;
  const broken = {...store,update:async command=>{
    if (++writes === 2) throw new Error('SENTINEL-storage');
    return store.update(command);
  }};
  await assert.rejects(createGovernanceRecorder({...options(store),store:broken}).collect(),{code:'STORAGE_UNAVAILABLE'});
  assert.equal(writes,2);
  await store.close();
  store = createSqliteStore({filename});
  await store.initialize();
  const recovered = createGovernanceRecorder(options(store));
  await recovered.collect();
  const reader = createGovernanceRecorder(options(store,exporter));
  const first = await reader.inspect();
  await recovered.collect();
  await recovered.collect();
  assert.deepEqual(await reader.inspect(),first);
  assert.equal(new Set(first.map(e=>e.id)).size,first.length);
  const snapshot = await reader.snapshot();
  const bundle = buildEvidenceBundle(snapshot,{framework:'iso-42001',period});
  assert.equal(verifyEvidenceBundle(bundle).status,'partial');
  assert.equal(verifyEvidenceBundle({...bundle,'summary.md':'changed'}).valid,false);
  assert.equal(payments,1);
  assert.ok(first.some(e=>e.kind==='approval' && e.data.decision==='rejected'));
  assert.ok(first.some(e=>e.kind==='migration'));
  assert.ok(first.some(e=>e.kind==='gap' && e.data.reason==='compaction'));
  assert.ok(!JSON.stringify([snapshot,bundle]).includes('SENTINEL'));
  await writeFile(join(dir,'snapshot.json'),JSON.stringify(snapshot)+'\n',{mode:0o600,flag:'wx',flush:true});
  const approved = snapshot.sources.find(b=>b.definition && b.run === first.find(e=>e.kind==='migration').run);
  const history = first.filter(e=>e.source===approved.source).map(e=>({position:e.position,
    event:e.data.event ?? e.kind,reviewer:e.subject,outcome:e.data.outcome,execution:e.data.execution}));
  const decisions = first.filter(e=>e.kind==='authorization');
  const authorizationHistory = decisions.map(({occurred,data})=>({
    occurred,operation:data.operation,resource:data.resourceKind,effect:data.effect,reason:data.reason,
    policyVersion:data.policyVersion,rule:data.rule
  }));
  assert.ok(authorizationHistory.some(row=>row.effect==='allow'));
  assert.ok(authorizationHistory.some(row=>row.effect==='deny'));
  console.log(JSON.stringify({period,payments,history,source:approved.source,
    authorizations:decisions.length,authorizationHistory,
    coverage:'partial',replayPayments:0},null,2));
} finally { await store.close(); }
