import { MayuraError, type ExecutionEvidence, type AuthorizationAuditSink, type AuthorizationAuditSnapshot, type Scope } from '@mayura/core';
import { sha256Hex } from '@mayura/core/host';
import { workflowHashMaterial, type AggregateStore, type RunRecords } from '@mayura/storage-contracts';
import type { RunRecording } from '@mayura/runtime';
import { projectContext, type GovernanceContext } from './registry.js';
import { z } from 'zod';
import { cancelled, canonical, check, conflict, hash, parse, plain, ref, time, validate,
  type GovernanceEvent, type GovernanceSnapshot } from './schema.js';
import { journal, type Bounds } from './journal.js';
import { projector, same, type Reference } from './project.js';

const name = z.string().min(1).max(512).regex(/^[^\u0000\ud800-\udfff]+$/u);
const tenant = z.strictObject({principalId:name,projectId:name});
const base = { instance:name, start:time.nullable() };
const registration = z.discriminatedUnion('type',[
  z.strictObject({ ...base,type:z.literal('lifecycle'),runId:name,
    definitions:z.array(z.strictObject({digest:ref,version:name})).max(64).optional() }),
  z.strictObject({ ...base,type:z.literal('run'),runId:name }),
  z.strictObject({ ...base,type:z.literal('recording'),runId:name }),
  z.strictObject({ ...base,type:z.literal('relay'),runId:name }),
  z.strictObject({ ...base,type:z.literal('authorization') }),
  z.strictObject({ ...base,type:z.literal('registry') }),
  z.strictObject({ ...base,type:z.literal('code'),runId:ref,phaseId:name }),
  z.strictObject({ ...base,type:z.literal('operator') })
]);
export type GovernanceSource = z.infer<typeof registration>;
export interface GovernanceOptions {
  readonly scope: Scope;
  /** Resolved and granted by the trusted host. Not a request body. */
  readonly authority: { readonly scope:Scope; readonly actorId:string; readonly allow:readonly string[] };
  readonly sources: readonly GovernanceSource[];
  readonly store: AggregateStore;
  readonly lifecycleStore?: Pick<AggregateStore,'read'|'events'>;
  /** Pass createDurableCodeAudit from mayura/code-mode-workflows. No driver or sandbox import. */
  readonly codeAudit?: (options:{store:AggregateStore;scope:Scope})=>{inspect(runId:string,phaseId:string):Promise<{
    readonly format:2;readonly runId:string;readonly phaseId:string;readonly executionId:string;readonly programDigest:string;
    readonly outcome:string;readonly evidence:readonly ExecutionEvidence[];
    readonly usage:{readonly toolCalls:number;readonly unknownCalls:number}
  }|undefined>};
  readonly codeStore?: AggregateStore;
  readonly runs?: Pick<RunRecords,'read'|'events'>;
  /** Return a lowercase 256-bit keyed pseudonym. Keep keys outside evidence storage. */
  readonly pseudonymize: (material:string) => string;
  readonly keyVersion: string;
  readonly now?: () => string;
}
type Declared = Extract<GovernanceEvent,{kind:'test'|'deployment'}>;
export interface GovernanceRecorder {
  collect(signal?: AbortSignal): Promise<void>;
  inspect(signal?: AbortSignal): Promise<readonly GovernanceEvent[]>;
  snapshot(signal?: AbortSignal): Promise<GovernanceSnapshot>;
  auditSink(instance:string): AuthorizationAuditSink;
  delivery(instance:string, window:{ start:string; end:string; baseline:AuthorizationAuditSnapshot|null;
    current:AuthorizationAuditSnapshot },signal?:AbortSignal): Promise<void>;
  recording(instance:string,record:RunRecording,terminalAt:string|null,signal?:AbortSignal):Promise<void>;
  relay(instance:string,event:{runId:string;stage:string;eventId:string;sequence:number},signal?:AbortSignal):Promise<void>;
  context(instance:string,id:string,at:string,entry:GovernanceContext,signal?:AbortSignal):Promise<void>;
  declare(instance:string,id:string,at:string,entry:Pick<Declared,'kind'|'data'>,signal?:AbortSignal):Promise<void>;
  loss(instance:string,id:string,reason:'observer_loss'|'unavailable'|'unobserved'|'reset',signal?:AbortSignal):Promise<void>;
}
// Read the minimum trusted header. Operational snapshots and outcomes can be large and sensitive.
// Never walk the payload or invoke an accessor just to establish a high-water mark.
function field<T extends object,K extends keyof T>(object:T,key:K):T[K] {
  check(object && typeof object === 'object' && (Array.isArray(object)
    ? Object.getPrototypeOf(object) === Array.prototype : [Object.prototype,null].includes(Object.getPrototypeOf(object))));
  const descriptor = Object.getOwnPropertyDescriptor(object,key);
  check(descriptor?.enumerable && 'value' in descriptor);
  return descriptor.value;
}

const denied = (): never => { throw new MayuraError('PERMISSION_DENIED','Governance authority required.'); };
/** Scope, source population and authority are fixed at construction. Never expose the recorder to model code. */
export function createGovernanceRecorder(options:GovernanceOptions): GovernanceRecorder {
  const scope = parse(tenant,plain(options.scope,2048));
  const auth = parse(z.strictObject({scope:tenant,actorId:name,allow:z.array(name).max(256)}),plain(options.authority,65536));
  if (!same(auth.scope,scope)) denied();
  const grant = (action:string) => { if (!auth.allow.includes(action)) denied(); };
  const version = parse(name,options.keyVersion);
  const {pseudonymize,store,lifecycleStore,runs,now = () => new Date().toISOString()} = options;
  const clock = () => parse(time,now());
  const token:Reference = (domain,value) => {
    if (typeof value === 'string') parse(name,value);
    else check((domain === 'event' && Array.isArray(value)) || (domain === 'scope' && value === scope));
    try { return parse(ref,pseudonymize(canonical([1,scope,version,domain,value]))); }
    catch { throw new MayuraError('INVALID_CONFIG','Invalid governance reference.'); }
  };
  const scopeRef = token('scope',scope);
  const registered = parse(z.array(registration).max(128),plain(options.sources,262144));
  check(registered.filter(s=>s.type === 'registry').length <= 1);
  const {codeAudit,codeStore} = options;
  let code:ReturnType<NonNullable<GovernanceOptions['codeAudit']>> | undefined;
  const streams = new Map(registered.map(spec => {
    const raw = 'runId' in spec ? spec.runId : null;
    const run = raw === null ? null : token('run',raw);
    const source = hash([scopeRef,spec.type,token('instance',spec.instance),run,spec.type === 'code' ? token('phase',spec.phaseId) : null]);
    const initial:Bounds = { type:spec.type,source,run,start:spec.start,end:null,count:0,cursor:0,
      highWater:null,definition:null,version:null,issues:[] };
    return [spec.instance,{ spec,initial,log:journal(store,scopeRef,initial),
      project:() => projector(scope,token,source,run,clock()) }] as const;
  }));
  check(streams.size === registered.length && new Set([...streams.values()].map(s=>s.initial.source)).size === streams.size);
  type Stream = (typeof streams extends Map<string,infer S> ? S : never);
  const select = (instance:string,type?:GovernanceSource['type']) => {
    grant('governance:capture');
    const stream = streams.get(instance);
    if (!stream || (type && stream.spec.type !== type)) return denied();
    return stream;
  };
  let active = 0;
  async function guarded<T>(work:()=>Promise<T>):Promise<T> {
    if (active >= 8) throw new MayuraError('LIMIT_EXCEEDED','Governance collection at capacity.');
    active++;
    try { return await work(); }
    catch (e) {
      const code = e instanceof MayuraError ? e.code : 'STORAGE_UNAVAILABLE';
      throw new MayuraError(code,'Governance operation failed. Check scope, source format and storage.');
    } finally { active--; }
  }
  const workflowScope = sha256Hex(workflowHashMaterial('mayura:scope:v1',scope));
  async function collect(stream:Stream, signal?:AbortSignal) {
    const {log,spec} = stream;
    if (spec.type === 'code') {
      if (!codeAudit || !codeStore) { await log.commit([],signal,{issues:['unavailable']}); return; }
      // Source capabilities are opened only after capture admission, never for offline readers.
      code ??= codeAudit({scope:{...scope},store:codeStore});
      const raw = await code.inspect(spec.runId,spec.phaseId);
      cancelled(signal);
      if (!raw) { await log.commit([],signal,{issues:['missing_phase']}); return; }
      const entry = plain(raw,1_048_576) as unknown as typeof raw;
      check(entry.format === 2 && entry.runId === spec.runId && entry.phaseId === spec.phaseId);
      const {emit} = stream.project();
      const rows = [emit('phase',null,null,'code','durable',{phase:token('phase',spec.phaseId),
        executionId:token('execution',entry.executionId),program:token('program',parse(ref,entry.programDigest)),
        outcome:entry.outcome,toolCalls:entry.usage.toolCalls,unknownCalls:entry.usage.unknownCalls})];
      for (const {runId,receipt:r} of entry.evidence) rows.push(emit(['receipt',runId,r.callId],null,null,
        'receipt','durable',{call:token('call',r.callId),tool:token('tool',r.toolId),execution:r.execution,
          disclosure:r.disclosure},null,token('run',runId)));
      await log.commit(rows,signal,{issues:[]});
      return;
    }
    if (spec.type !== 'lifecycle' && spec.type !== 'run') return;
    const { state:{bounds:b} } = await log.read();
    const id = spec.runId;
    const address = { owner:canonical(scope),runId:id,...(signal ? {signal} : {}) };
    let highWater:number|undefined, definition:string|null=null, version:string|null=null;
    const end = clock();
    cancelled(signal);
    if (spec.type === 'lifecycle') {
      const row = await lifecycleStore?.read(workflowScope,id);
      if (row) {
        const state = field(row,'state'), digest = parse(ref,field(row,'definitionHash'));
        check(field(row,'scope') === workflowScope && field(row,'id') === id && field(state,'format') === 5
          && field(state,'definition') === digest);
        // Lifecycle v5 writes exactly one event per version, including creation and migration.
        highWater = field(row,'version');
        definition = token('definition',digest);
        const match = spec.definitions?.filter(d=>d.digest === digest) ?? [];
        check(match.length <= 1);
        if (match.length) version = token('version',match[0]!.version);
      }
    } else {
      const view = await runs?.read(address);
      if (view) { check(field(view,'runId') === id); highWater = field(view,'lastSequence'); }
    }
    if (highWater === undefined) {
      await log.commit([],signal,{end,highWater:b.highWater,issues:['missing_history']});
      return;
    }
    check(Number.isSafeInteger(highWater) && highWater >= (b.highWater ?? b.cursor));
    let after = b.cursor;
    for (let pages=0; pages<32; pages++) {
      cancelled(signal);
      const p = stream.project();
      const page:GovernanceEvent[] = [];
      if (after < highWater) {
        if (spec.type === 'lifecycle') {
          const rows = await lifecycleStore!.events(workflowScope,id,after);
          check(Array.isArray(rows) && rows.length <= 1000);
          for (let index=0;index<rows.length;index++) {
            const row = field(rows,index);
            const e = p.workflow(row);
            if (e.position! > highWater) break;
            page.push(e);
          }
        } else {
          const rows = await runs!.events({...address,after,limit:1000});
          check(Array.isArray(rows) && rows.length <= 1000);
          for (let index=0;index<rows.length;index++) {
            const row = field(rows,index);
            const e = p.runtime(row,id);
            if (e.position! > highWater) break;
            page.push(e);
          }
        }
      }
      for (const event of page) {
        if (event.position !== after+1 && !(event.kind === 'gap' && event.data.from === after+1
          && event.data.to === event.position && event.position! > after)) conflict();
        after = event.position!;
      }
      const done = after === highWater;
      await log.commit(page,signal,{ end,highWater,definition,version,
        issues:done ? [] : page.length ? ['truncated'] : ['missing_history'] });
      if (done || !page.length) return;
    }
  }
  async function read(signal?:AbortSignal):Promise<GovernanceSnapshot> {
    grant('governance:read');
    const sources:Bounds[] = [], events:GovernanceEvent[] = [];
    const ordered = [...streams.values()].sort((a,b)=>a.initial.source < b.initial.source ? -1 : 1);
    for (const {log} of ordered) {
      cancelled(signal);
      const {state,version:stored} = await log.read();
      const b = state.bounds;
      if (!stored) b.issues.push('missing_source');
      if (events.length + b.count > 12000) throw new MayuraError('LIMIT_EXCEEDED','Reduce the evidence partition.');
      const batch = await log.history(state,signal);
      events.push(...batch);
      if (b.type === 'authorization') {
        const windows = batch.filter(e=>e.kind === 'delivery');
        for (const window of windows) if (window.occurred && (!b.end || window.occurred > b.end)) b.end = window.occurred;
      }
      sources.push(b);
    }
    cancelled(signal);
    return validate({schema:1,scope:scopeRef,keyVersion:token('keyVersion',version),exporter:token('identity',auth.actorId),
      asOf:clock(),sources,events});
  }
  return {
    collect: signal => guarded(async()=>{
      grant('governance:capture');
      for (const s of streams.values()) { cancelled(signal); await collect(s,signal); }
    }),
    inspect: signal => guarded(async()=> (await read(signal)).events),
    snapshot: signal => guarded(async()=>{ grant('governance:export'); return read(signal); }),
    auditSink(instance) {
      grant('authz:audit');
      const s = select(instance,'authorization');
      return (value,{signal}) => guarded(async()=>s.log.commit([s.project().audit(value)],signal));
    },
    delivery: (instance,window,signal) => guarded(async()=>{
      grant('authz:audit');
      const s = select(instance,'authorization');
      const w = plain(window,4096) as unknown as typeof window;
      check(w && w.start <= w.end);
      await s.log.commit([s.project().emit(['window',w.start,w.end],w.end,null,'delivery','observation',
        {start:w.start,baseline:w.baseline,end:w.current})],signal);
    }),
    recording: (instance,value,at,signal) => guarded(async()=>{
      const s = select(instance,'recording');
      await s.log.commit(s.project().recording(value,at),signal);
    }),
    relay: (instance,value,signal) => guarded(async()=>{
      const s = select(instance,'relay');
      const e = plain(value,65536) as unknown as typeof value;
      check(s.spec.type === 'relay' && s.spec.runId === e.runId && e.sequence > 0);
      await s.log.commit([s.project().emit([parse(name,e.eventId),e.stage],null,null,'relay','observation',
        {stage:e.stage,sequence:e.sequence})],signal);
    }),
    context: (instance,id,at,value,signal) => guarded(async()=>{
      const s = select(instance,'registry');
      const entry = projectContext(value,token);
      await s.log.commit([s.project().emit(parse(name,id),parse(time,at),null,entry.kind,
        entry.provenance,entry.data,auth.actorId)],signal);
    }),
    declare: (instance,id,at,value,signal) => guarded(async()=>{
      const s = select(instance,'operator');
      const e = plain(value,4096) as unknown as typeof value;
      check(e.kind === 'deployment' || e.kind === 'test');
      await s.log.commit([s.project().emit(parse(name,id),parse(time,at),null,e.kind,
        e.kind === 'test' ? 'test' : 'declaration',e.data,auth.actorId)],signal);
    }),
    loss: (instance,id,reason,signal) => guarded(async()=>{
      const s = select(instance);
      if (s.spec.type === 'authorization') grant('authz:audit');
      check(!['run','lifecycle'].includes(s.spec.type) &&
        ['observer_loss','unavailable','unobserved','reset'].includes(reason));
      await s.log.commit([s.project().emit(parse(name,id),null,null,'gap','observation',{reason,from:null,to:null})],signal);
    })
  };
}
export function createGovernanceSnapshot(recorder:GovernanceRecorder,signal?:AbortSignal):Promise<GovernanceSnapshot> {
  return recorder.snapshot(signal);
}
