import { snapshotAuthorizationAuditEvent, type AuthorizationAuditEvent, type RunEvent, type Scope } from '@mayura/core';
import { snapshotRunEventMetadata } from '@mayura/observability';
import type { RunRecording } from '@mayura/runtime';
import type { StoredEvent } from '@mayura/storage-contracts';
import { check, eventId, eventSchema, lifecycle, parse, plain, ref, type GovernanceEvent } from './schema.js';

export type Reference = (domain: string, value: unknown) => string;
export const same = (a: Scope, b: Scope) => a?.principalId === b.principalId && a.projectId === b.projectId;
export function projector(scope: Scope, token: Reference, source: string, run: string | null, captured: string) {
  const opt = (domain: string, v: unknown) => v == null ? null : token(domain,v);
  function emit(key: unknown, occurred: unknown, position: number | null, kind: GovernanceEvent['kind'],
    provenance: GovernanceEvent['provenance'], data: unknown, actor?: unknown, binding = run): GovernanceEvent {
    const ids = { scope: token('scope',scope), source, kind, origin: token('event', [source,key]) };
    return parse(eventSchema, { schema: 1, ...ids, id: eventId(ids), occurred, captured, position,
      provenance, data, subject: opt('identity',actor), run: binding });
  }
  function workflow(input: StoredEvent): GovernanceEvent {
    const { type, data: d, sequence: n, createdAt: at } = plain(input,70_000) as unknown as StoredEvent;
    check(typeof type === 'string' && d && typeof d === 'object' && !Array.isArray(d));
    if (type === 'run.migrated') {
      check(d.actorId);
      return emit(n,at,n,'migration','durable',{ migration: token('migration',d.migrationId),
        fromDefinition: token('definition',parse(ref,d.from)), toDefinition: token('definition',parse(ref,d.to)) },d.actorId);
    }
    if (!lifecycle.safeParse(type).success) return emit(n,at,n,'gap','observation',{ reason:'unsupported', from:n, to:n });
    const node = type.startsWith('lifecycle.run.') ? null : token('node',d.nodeId);
    return emit(n,at,n,'lifecycle','durable',{ event:type, node,
      call: type === 'lifecycle.step.dispatching' ? token('call',d.callId) : null,
      approvalDigest: type === 'lifecycle.approval.requested' ? token('approval',parse(ref,d.digest)) : null,
      outcome: type === 'lifecycle.run.completed' ? d.status : type === 'lifecycle.step.completed' ? d.outcome ?? null : null,
      execution: type === 'lifecycle.effect.receipt' ? d.execution : null,
      code: type === 'lifecycle.step.blocked' || type === 'lifecycle.step.failed' ? d.code ?? null : null
    },type === 'lifecycle.approval.resolved' ? d.humanId : null);
  }
  function runtime(input: RunEvent, expected: string): GovernanceEvent {
    const row = plain(input,1_048_576) as unknown as RunEvent;
    // RunRecords.abandon appends a minimal terminal status without normal runtime budget metadata.
    if (row.runId === expected && row.type === 'run.completed' && row.metadata.status === 'outcome_unknown'
      && Object.keys(row.metadata).length === 1)
      return emit(row.sequence,row.timestamp,row.sequence,'runtime','durable',
        {event:row.type,model:null,call:null,tool:null,outcome:'outcome_unknown',
          approvalDigest:null,execution:null,disclosure:null});
    const e = snapshotRunEventMetadata(row,expected);
    const { sequence:n, timestamp:at, metadata:m } = e;
    if (e.type === 'events.gap') return emit(n,at,n,'gap','observation',{reason:'compaction',from:m.from,to:m.to});
    if (e.type === 'approval.resolved') return emit(n,at,n,'approval','durable',{
      call:token('call',m.callId),tool:token('tool',m.toolId),decision:m.decision },m.actorId);
    return emit(n,at,n,'runtime','durable',{ event:e.type, model:opt('model',m.modelId),
      call:opt('call',m.callId), tool:opt('tool',m.toolId),
      outcome:['tool.completed','delegate.completed','run.completed'].includes(e.type) ? m.status : null,
      approvalDigest:e.type === 'approval.requested' ? token('approval',m.digest) : null,
      execution:m.execution ?? null,disclosure:m.disclosure ?? null });
  }
  function audit(input: AuthorizationAuditEvent) {
    const { request:r, decision:d, timestamp, id } = snapshotAuthorizationAuditEvent(input);
    check(r && same(r.subject,scope) && same(r.resource.scope,scope));
    return emit(id,timestamp,null,'authorization','observation',{ action:token('action',r.action),
      operation:['execute','approve','read','resume','write','delete','create','list','cancel','inspect'].includes(r.action)
        ? r.action : 'other', resource:token(r.resource.kind,r.resource.id), resourceKind:r.resource.kind, effect:d.effect, reason:d.reason,
      rule:opt('rule',d.ruleId), policyVersion:token('policyVersion',d.policyVersion) },r.subject.principalId);
  }
  // Only trusted persisted source records. No invocation, replay or attribution of a terminal
  // recording timestamp to a possibly much earlier approval or individual tool call.
  function recording(input: RunRecording, terminalAt: string | null) {
    const r = plain(input,1_048_576) as unknown as RunRecording;
    check(same(r.scope,scope) && token('run',r.runId) === run && Array.isArray(r.approvals));
    const out: GovernanceEvent[] = [];
    if (r.reconciliation) {
      const c = r.reconciliation;
      // Server reconciliation closes a claimed turn with an unknown outcome. Its operator
      // receipt cannot replace the original execution or carry a new transcript.
      check(r.outcome.status === 'outcome_unknown' && !r.outcome.receipt && !r.outcome.evidence?.length
        && !r.approvals.length && Array.isArray(r.messages) && !r.messages.length);
      check(c.format === 1 && c.workerStopped === true && c.actorId && typeof c.reconciledAtMs === 'number'
        && Number.isSafeInteger(c.reconciledAtMs) && c.reconciledAtMs >= 0 && c.reconciledAtMs <= 8.64e15
        && typeof c.expectedVersion === 'number' && Number.isSafeInteger(c.expectedVersion) && c.expectedVersion > 0
        && typeof c.expectedHolderId === 'string' && c.expectedHolderId.length > 0 && ref.safeParse(c.reviewDigest).success);
      out.push(emit(['reconciliation',c.commandId],new Date(c.reconciledAtMs).toISOString(),null,
        'reconciliation','durable',{ effect:c.effect, command:token('command',c.commandId),
          evidence:token('investigation',c.evidenceRef) },c.actorId));
      return out;
    }
    out.push(emit('terminal',terminalAt,null,'run','durable',{outcome:r.outcome.status}));
    for (const a of r.approvals) out.push(emit(['approval',a.callId],null,null,'approval','durable',{
      call:token('call',a.callId),tool:token('tool',a.toolId),decision:a.decision },a.actorId));
    const evidence = [...(r.outcome.evidence ?? [])];
    if (r.outcome.receipt) evidence.push({runId:r.runId,receipt:r.outcome.receipt});
    for (const {runId,receipt} of evidence) {
      out.push(emit(['receipt',runId,receipt.callId],null,null,'receipt','durable',{
        call:token('call',receipt.callId),tool:token('tool',receipt.toolId),
        execution:receipt.execution,disclosure:receipt.disclosure },null,token('run',runId)));
    }
    return out;
  }
  return { emit, workflow, runtime, audit, recording };
}
