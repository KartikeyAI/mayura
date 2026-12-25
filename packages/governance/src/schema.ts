import { MayuraError, jsonValue, type JsonObject } from '@mayura/core';
import { sha256Hex } from '@mayura/core/host';
import { z } from 'zod';

export function check(condition: unknown): asserts condition {
  if (!condition) throw new MayuraError('INVALID_INPUT', 'Invalid or inconsistent governance evidence.');
}
export function conflict(): never {
  throw new MayuraError('CONFLICT', 'Governance source conflict. Inspect the registered source.');
}
export function cancelled(signal?: AbortSignal): void {
  if (signal?.aborted) throw new MayuraError('CANCELLED', 'Governance operation cancelled.');
}
export const limit = 16_777_216;
export function plain(value: unknown, maxBytes = limit) {
  return jsonValue(value, { maxBytes, maxNodes: 600_000, maxDepth: 20 });
}
export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  check(result.success);
  return result.data;
}
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (!value || typeof value !== 'object') return JSON.stringify(value);
  const fields = value as JsonObject;
  return '{' + Object.keys(fields).sort().map(k => JSON.stringify(k) + ':' + canonical(fields[k])).join(',') + '}';
}
export const hash = (value: unknown) => sha256Hex(canonical(value));
export const ref = z.string().regex(/^[a-f0-9]{64}$/);
export const time = z.string().refine(t => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(t)
  && Number.isFinite(Date.parse(t)) && new Date(t).toISOString() === t);
export const count = z.int().nonnegative();
const disclosure = z.enum(['released','withheld']);
const execution = z.enum(['not_started','succeeded','failed','unknown']);
const outcome = z.enum(['succeeded','failed','blocked','cancelled','outcome_unknown']);
export const lifecycle = z.enum([
  'lifecycle.run.created','lifecycle.run.completed','lifecycle.run.waiting','lifecycle.run.paused',
  'lifecycle.run.resumed','lifecycle.run.cancelled','lifecycle.run.recovery_required',
  'lifecycle.step.dispatching','lifecycle.step.completed','lifecycle.step.failed','lifecycle.step.blocked',
  'lifecycle.step.abandoned','lifecycle.step.skipped','lifecycle.step.bypassed','lifecycle.effect.receipt',
  'lifecycle.approval.requested','lifecycle.approval.resolved','lifecycle.approval.expired',
  'lifecycle.human.requested','lifecycle.human.responded','lifecycle.human.invalid','lifecycle.human.timed_out',
  'lifecycle.signal.received','lifecycle.signal.invalid','lifecycle.signal.delivered','lifecycle.signal.timed_out',
  'lifecycle.signal.waiting','lifecycle.timer.fired','lifecycle.timer.invalid','lifecycle.timer.scheduled'
]);
const counter = z.strictObject({ produced: count, delivered: count, failed: count, timedOut: count,
  cancelled: count, dropped: count, inFlight: count });
export const sources = z.enum(['lifecycle','run','authorization','recording','relay','operator','registry','code']);
export const reasons = z.enum(['compaction','unsupported','observer_loss','missing_history','unknown_baseline',
  'reset','unobserved','truncated','missing_outcome','unavailable','undated','open_period','window','missing_source',
  'unbounded','delivery_loss','in_flight','unknown_policy','missing_identity','model_drift','missing_owner','unknown_version','unregistered_agent','missing_phase']);
const base = {
  schema: z.literal(1), scope: ref, source: ref, origin: ref, id: ref, position: count.nullable(),
  captured: time, occurred: time.nullable(), run: ref.nullable(), subject: ref.nullable()
};
const fact = <K extends string, C extends string, T extends z.ZodRawShape>(kind: K, provenance: C, data: T) =>
  z.strictObject({ ...base, kind: z.literal(kind), provenance: z.literal(provenance), data: z.strictObject(data) });
export const eventSchema = z.discriminatedUnion('kind', [
  fact('authorization','observation',{ action: ref, operation:z.enum(['execute','approve','read','resume','write','delete','create','list','cancel','inspect','other']), resource: ref, resourceKind: z.enum(['agent','tool','run','workflow',
    'thread','memory','rag_document','human_request','server']), effect: z.enum(['allow','deny']),
    reason: z.enum(['allowed','no_match','explicit_deny','scope_mismatch','permission_denied','invalid_request',
      'unavailable','cancelled','limit_exceeded']), rule: ref.nullable(), policyVersion: ref }),
  fact('delivery','observation',{ start: time, baseline: counter.nullable(), end: counter }),
  fact('lifecycle','durable',{ event: lifecycle, node: ref.nullable(), call: ref.nullable(),
    approvalDigest: ref.nullable(), outcome: outcome.nullable(), execution: execution.nullable(),
    code: z.enum(['INVALID_INPUT','PERMISSION_DENIED','BUDGET_EXCEEDED']).nullable() }),
  fact('migration','durable',{ migration: ref, fromDefinition: ref, toDefinition: ref }),
  fact('relay','observation',{ stage: z.enum(['onWait','onResume','onApprovalRequested','onApprovalResolved',
    'afterExecution','onError','onCancel','onBlocked','onFinally']), sequence: count }),
  fact('approval','durable',{ call: ref, tool: ref, decision: z.enum(['approved','rejected','expired']) }),
  fact('run','durable',{ outcome }),
  fact('receipt','durable',{ call: ref, tool: ref, execution, disclosure }),
  fact('reconciliation','durable',{ effect: execution, evidence: ref, command: ref }),
  fact('runtime','durable',{ event: z.enum(['run.started','history.applied','model.started','model.completed',
    'tool.started','tool.completed','hook.started','hook.completed','step.started','step.completed',
    'delegate.started','delegate.completed','run.completed','output.delta','output.withheld','approval.requested',
    'run.paused','run.resumed']), model: ref.nullable(), call: ref.nullable(), tool: ref.nullable(), outcome: outcome.nullable(),
    approvalDigest:ref.nullable(), execution:execution.nullable(), disclosure:disclosure.nullable() }),
  fact('gap','observation',{ reason: reasons, from: count.nullable(), to: count.nullable() }),
  fact('inventory','declaration',{ agent:ref, revision:ref, purpose:z.enum(['support','payments','operations','research','other']),
    team:ref.nullable(), environment:z.enum(['local','ci','staging','production']), deployment:ref,
    tools:z.array(ref).max(128), model:ref, provider:ref, modelVersion:ref.nullable(), policies:z.array(ref).max(32),
    state:z.enum(['active','retired']) }),
  fact('model','observation',{ agent:ref, requested:ref, actual:ref.nullable(), provider:ref.nullable(),
    version:ref.nullable(), fallback:z.boolean().nullable() }),
  fact('policy','declaration',{ policy:ref, version:ref, change:ref, approval:ref.nullable(),
    until:time.nullable(), source:ref, artifactDigest:ref.nullable() }),
  fact('code','durable',{ phase:ref, executionId:ref, program:ref, outcome, toolCalls:count, unknownCalls:count }),
  fact('test','test',{ revision: ref, environment: z.enum(['local','ci','staging','production']),
    suite: ref, result: z.enum(['passed','failed']), synthetic: z.boolean() }),
  fact('deployment','declaration',{ revision: ref, approval: ref, environment: z.enum(['staging','production']) })
]);
export type GovernanceEvent = z.infer<typeof eventSchema>;
export type Payload = PickFields<GovernanceEvent>;
type PickFields<E> = E extends GovernanceEvent ? Pick<E,'kind'|'provenance'|'data'> : never;
export const bound = z.strictObject({ source: ref, type: sources, run: ref.nullable(), start: time.nullable(),
  end: time.nullable(), cursor: count, count, highWater: count.nullable(), definition: ref.nullable(),
  version: ref.nullable(), issues: z.array(reasons).max(32) });
export const header = z.strictObject({ schema: z.literal(1), scope: ref, keyVersion: ref, exporter: ref,
  asOf: time, sources: z.array(bound).max(128) });
export const snapshot = header.extend({ events: z.array(eventSchema).max(12000) });
export type GovernanceSnapshot = z.infer<typeof snapshot>;
export const eventId = (e: Pick<GovernanceEvent,'scope'|'source'|'origin'|'kind'>) =>
  hash([1,e.scope,e.source,e.origin,e.kind]);
export const allowed: Record<z.infer<typeof sources>, readonly GovernanceEvent['kind'][]> = {
  lifecycle: ['lifecycle','migration'], run: ['runtime','approval'], relay: ['relay'],
  authorization: ['authorization','delivery'], recording: ['run','approval','receipt','reconciliation'],
  operator: ['test','deployment'], registry:['inventory','policy','model'], code:['code','receipt']
};

export function checkFact(e:GovernanceEvent, b:z.infer<typeof bound>):void {
  check(e.source === b.source && e.id === eventId(e) && (e.kind === 'gap' || allowed[b.type].includes(e.kind)));
  if (e.kind !== 'receipt') check(e.run === b.run);
  else check(e.run);
  if (!['authorization','approval','lifecycle','migration','test','deployment','reconciliation','inventory','model','policy'].includes(e.kind))
    check(!e.subject);
  if (e.kind === 'inventory' || e.kind === 'policy' || e.kind === 'model') check(e.subject && e.occurred);
  if (e.kind === 'code') check(e.data.unknownCalls <= e.data.toolCalls && !e.occurred);
  if (e.kind === 'receipt' || e.kind === 'approval' || e.kind === 'run') {
    if (b.type === 'recording' && e.kind !== 'run' || b.type === 'code') check(e.occurred === null);
  }
  if (e.kind === 'relay') check(!e.occurred && e.data.sequence > 0);
  if (e.kind === 'approval' && b.type === 'run') check(e.occurred);
  if (e.kind === 'runtime' || e.kind === 'lifecycle' || e.kind === 'migration' || e.kind === 'authorization'
    || e.kind === 'test' || e.kind === 'deployment' || e.kind === 'reconciliation') check(e.occurred);
  if (e.kind === 'authorization') check(e.subject && (e.data.effect === 'allow') === (e.data.reason === 'allowed'));
  if (e.kind === 'lifecycle') {
    const d = e.data;
    check((d.event === 'lifecycle.approval.requested') === !!d.approvalDigest
      && (d.event === 'lifecycle.approval.resolved') === !!e.subject
      && (d.event === 'lifecycle.effect.receipt') === !!d.execution
      && (d.event === 'lifecycle.step.dispatching') === !!d.call
      && (d.event.startsWith('lifecycle.run.') === !d.node));
  }
  if (e.kind === 'runtime') {
    const d = e.data;
    const completed = d.event === 'tool.completed';
    check(!!d.execution === !!d.disclosure && (!d.execution || completed));
    check((completed || d.event === 'run.completed' || d.event === 'delegate.completed') === !!d.outcome);
    check((d.event === 'approval.requested') === !!d.approvalDigest);
    check((completed || d.event === 'tool.started' || d.event === 'approval.requested') === !!d.tool);
    if (d.tool) check(d.call);
    if (d.disclosure) check((d.disclosure === 'released') === (d.outcome === 'succeeded')
      && (d.disclosure !== 'released' || d.execution === 'succeeded'));
  }
  if (e.kind === 'receipt' && e.data.disclosure === 'released') check(e.data.execution === 'succeeded');
  if (e.kind === 'delivery') check(e.occurred && e.data.start <= e.occurred);
  if (e.kind === 'migration' || e.kind === 'test' || e.kind === 'deployment' || e.kind === 'reconciliation') check(e.subject);
  if (e.kind === 'lifecycle') {
    const d = e.data;
    check(d.event === 'lifecycle.run.completed' ? !!d.outcome : !d.outcome || d.event === 'lifecycle.step.completed');
    check(!d.code || d.event === 'lifecycle.step.blocked' || d.event === 'lifecycle.step.failed');
  }
  if (e.kind === 'gap') check(e.data.from === null ? e.data.to === null : e.data.to !== null && e.data.from <= e.data.to);
}

/** The same validator handles persisted rows, exported snapshots and offline evidence. */
export function validate(input: unknown, subset = false): GovernanceSnapshot {
  const s = parse(snapshot, plain(input));
  const bounds = new Map(s.sources.map(b => [b.source,b]));
  check(bounds.size === s.sources.length);
  check(s.sources.filter(b=>b.type === 'registry').length <= 1);
  // Offline verification combines period facts and contextual gap markers. Restore
  // stream order before checking ranges. The verifier then compares the original bytes.
  if (subset) s.events.sort((a,b)=>(a.position ?? 0)-(b.position ?? 0));
  const discarded = new Map<string,number>();
  const ids = new Set<string>(), last = new Map<string,number>(), totals = new Map<string,number>();
  for (const e of s.events) {
    const b = bounds.get(e.source);
    check(b && e.scope === s.scope && e.id === eventId(e) && !ids.has(e.id) && e.captured <= s.asOf
      && (!e.occurred || e.occurred <= e.captured));
    checkFact(e,b);
    if (b.type === 'lifecycle' || b.type === 'run') {
      if (e.kind === 'gap') check(e.data.from && e.data.to === e.position && e.occurred
        && (b.type === 'run' ? e.data.reason === 'compaction' : e.data.reason === 'unsupported'));
      const previous = last.get(b.source) ?? 0;
      check(e.position && e.position > previous && e.position <= b.cursor);
      const first = e.kind === 'gap' ? e.data.from : e.position;
      check(first && first > previous && (subset || first === previous + 1));
      if (b.type === 'lifecycle') check(first === e.position);
      if (e.kind === 'gap') discarded.set(e.source,(discarded.get(e.source) ?? 0)+(e.position-first));
      last.set(b.source,e.position);
    } else {
      check(e.position === null);
      if (e.kind === 'gap') check(!e.occurred && e.data.from === null &&
        ['observer_loss','unavailable','unobserved','reset'].includes(e.data.reason));
    }
    ids.add(e.id);
    totals.set(e.source,(totals.get(e.source) ?? 0)+1);
  }
  for (const b of s.sources) {
    check(['lifecycle','recording','run','relay','code'].includes(b.type) === !!b.run);
    if (b.type !== 'lifecycle') check(!b.definition && !b.version);
    if (b.type === 'lifecycle' || b.type === 'run') {
      check(b.highWater === null ? !b.cursor && !b.count : b.end !== null);
      check(b.count <= b.cursor && (b.cursor === 0 || b.count > 0));
      check(b.cursor - b.count === (discarded.get(b.source) ?? 0));
    } else check(b.highWater === null && b.cursor === 0);
    if (b.type === 'lifecycle' && b.highWater !== null) check(b.definition);
    check(b.count <= 6000 && (!b.version || b.definition));
    check((b.start === null || b.start <= (b.end ?? s.asOf)) && (!b.end || b.end <= s.asOf)
      && (b.highWater === null || b.cursor <= b.highWater)
      && (subset ? (totals.get(b.source) ?? 0) <= b.count : (totals.get(b.source) ?? 0) === b.count)
      && (subset || (last.get(b.source) ?? 0) === b.cursor));
  }
  checkHistory(s.events);
  return s;
}

/** Only one authoritative registry per scope/partition. Intervals are half-open and immutable.
 * A rollback is a new change reference. Duplicate deliveries are removed before this check. */
export function checkHistory(events:readonly GovernanceEvent[]) {
  const seen = new Set<string>();
  const ends = new Map<string,string|null>();
  const rows = events.filter(e=>e.kind==='policy' || e.kind==='inventory')
    .sort((a,b)=>a.occurred === b.occurred ? 0 : a.occurred! < b.occurred! ? -1 : 1);
  for (const row of rows) {
    check(row.occurred);
    if (row.kind === 'policy') {
      const d = row.data, last = ends.get(d.policy);
      if (seen.has(d.change) || last === null || (last && last > row.occurred) ||
        (d.until && d.until <= row.occurred)) conflict();
      seen.add(d.change);
      ends.set(d.policy,d.until);
    } else {
      const d = row.data;
      const id = hash([d.agent,d.revision]), at = hash([d.agent,row.occurred]);
      if (seen.has(id) || seen.has(at)) conflict();
      seen.add(id); seen.add(at);
    }
  }
}
