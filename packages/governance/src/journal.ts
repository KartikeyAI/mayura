import type { JsonObject } from '@mayura/core';
import { isStorageError, type AggregateStore } from '@mayura/storage-contracts';
import { z } from 'zod';
import { bound, cancelled, checkFact, checkHistory, check, conflict, eventSchema, hash, parse, plain, ref, type GovernanceEvent } from './schema.js';

const stateSchema = z.strictObject({ format:z.literal(1), scope:ref, bounds:bound, seen:z.record(ref,ref) });
type State = z.infer<typeof stateSchema>;
export type Bounds = State['bounds'];
export const fingerprint = ({ captured: _time, ...immutable }: GovernanceEvent) => hash(immutable);

/** A single stream per aggregate. The index covers only this bounded retention partition.
 * Initialize empty so competing first pages never race on different creation payloads. */
export function journal(store: AggregateStore, scope: string, initial: Bounds) {
  const key = { scope: 'governance:v1:' + scope, id: initial.source };
  const definitionHash = hash(['governance',1,scope,initial.source]);
  const identity = { ...key, definitionHash, idempotencyKey:key.id };
  const empty: State = { format:1, scope, bounds:initial, seen:{} };
  async function read() {
    const row = await store.read(key.scope,key.id);
    if (!row) return { version:0, state:{...empty,bounds:{...initial,issues:[]}} };
    check(row.id === key.id && row.scope === key.scope && row.idempotencyKey === key.id && row.definitionHash === definitionHash);
    const state = parse(stateSchema,plain(row.state,1_048_576));
    const b = state.bounds;
    check(state.scope === scope && b.source === initial.source && b.run === initial.run && b.type === initial.type
      && b.start === initial.start && b.count === Object.keys(state.seen).length);
    return { version:row.version, state };
  }

  async function commit(batch: GovernanceEvent[], signal?: AbortSignal, scan?: Partial<Bounds>) {
    check(batch.length <= 1000);
    for (const event of batch) {
      checkFact(event,initial);
      check(event.scope === scope && (!event.occurred || event.occurred <= event.captured));
    }
    if (scan?.end && initial.start) check(initial.start <= scan.end);
    for (let attempt=0; attempt<8; attempt++) {
      cancelled(signal);
      const {version,state} = await read();
      cancelled(signal);
      try {
        if (!version) {
          await store.create({ ...identity, state:empty, events:[] });
          continue;
        }
        const b = state.bounds;
        if (b.type === 'registry' && batch.some(e=>!state.seen[e.id] && e.kind !== 'model')) {
          // Read under the version used by the CAS. Racing changes force revalidation.
          const prior = await history(state,signal);
          checkHistory([...prior,...batch.filter(e=>!state.seen[e.id])]);
        }
        const events: { type:string; data:JsonObject }[] = [];
        for (const e of batch) {
          const signature = fingerprint(e);
          if (state.seen[e.id]) {
            if (state.seen[e.id] !== signature) conflict();
            continue;
          }
          if (e.position !== null) {
            if (e.position !== b.cursor+1 && !(e.kind === 'gap' && e.data.from === b.cursor+1 && e.data.to === e.position)) conflict();
            b.cursor = e.position;
          }
          check(++b.count <= 6000);
          state.seen[e.id] = signature;
          events.push({ type:'governance.v1', data:e });
        }
        const old = hash(b);
        // CAS retries can observe another collector's newer page. Source progress wins
        // over wall time. Never mix a newer cursor with an older definition or bound.
        if (scan && (scan.highWater ?? -1) >= (b.highWater ?? -1)) {
          const advanced = (scan.highWater ?? -1) > (b.highWater ?? -1);
          if (!advanced && scan.definition && b.definition && scan.definition !== b.definition) conflict();
          if (scan.definition && scan.definition === b.definition && b.version && scan.version && b.version !== scan.version)
            conflict();
          if (advanced || !b.end || (scan.end ?? '') >= b.end) {
            const version = scan.definition === b.definition ? scan.version ?? b.version : scan.version;
            Object.assign(b,scan);
            if (version) b.version = version;
            if (b.cursor === b.highWater && b.issues.includes('truncated')) b.issues = [];
          }
        }
        check(b.highWater === null || b.cursor <= b.highWater);
        if (!events.length && hash(b) === old) return;
        cancelled(signal);
        await store.update({ ...key,expectedVersion:version,state,events });
        return;
      } catch (error) {
        if (!isStorageError(error,'CONFLICT')) throw error;
      }
    }
    conflict();
  }
  async function history(state: State, signal?: AbortSignal) {
    const events: GovernanceEvent[] = [];
    while (events.length < state.bounds.count) {
      cancelled(signal);
      const page = await store.events(key.scope,key.id,events.length);
      check(page.length && page.length <= 1000);
      for (const row of page) {
        if (events.length === state.bounds.count) break;
        check(row.sequence === events.length+1 && row.type === 'governance.v1');
        const e = parse(eventSchema,plain(row.data,65536));
        check(e.scope === scope && e.source === key.id && state.seen[e.id] === fingerprint(e));
        events.push(e);
      }
    }
    return events;
  }
  return {read,commit,history};
}
