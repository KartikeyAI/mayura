import { z } from 'zod';
import { parse, plain, ref, time, type Payload } from './schema.js';
import type { Reference } from './project.js';

const id = z.string().min(1).max(256);
const input = z.discriminatedUnion('kind',[
  z.strictObject({kind:z.literal('inventory'),agent:id,revision:id,purpose:z.enum(['support','payments','operations','research','other']),
    team:id.nullable(),environment:z.enum(['local','ci','staging','production']),deployment:id,tools:z.array(id).max(128),
    model:id,provider:id,modelVersion:id.nullable(),policies:z.array(id).max(32),state:z.enum(['active','retired'])}),
  z.strictObject({kind:z.literal('policy'),policy:id,version:id,change:id,approval:id.nullable(),source:id,
    until:time.nullable(),artifactDigest:ref.nullable()}),
  z.strictObject({kind:z.literal('model'),agent:id,requested:id,actual:id.nullable(),provider:id.nullable(),
    version:id.nullable(),fallback:z.boolean().nullable()})
]);
export type GovernanceContext = z.infer<typeof input>;

/** The host supplies declarations and model observations independently. No guessed fallbacks. */
export function projectContext(value:GovernanceContext, token:Reference): Payload {
  const nullable = (domain:string,v:string|null) => v === null ? null : token(domain,v);
  const d = parse(input,plain(value,65536));
  switch(d.kind) {
    case 'inventory': return {kind:d.kind,provenance:'declaration',data:{
      agent:token('agent',d.agent),revision:token('revision',d.revision),purpose:d.purpose,
      team:nullable('team',d.team),environment:d.environment,deployment:token('deployment',d.deployment),
      tools:d.tools.map(t=>token('tool',t)).sort(),model:token('model',d.model),provider:token('provider',d.provider),
      modelVersion:nullable('modelVersion',d.modelVersion),policies:d.policies.map(p=>token('policy',p)).sort(),state:d.state }};
    case 'policy': return {kind:d.kind,provenance:'declaration',data:{
      policy:token('policy',d.policy),version:token('policyVersion',d.version),change:token('change',d.change),
      approval:nullable('policyApproval',d.approval),source:token('policySource',d.source),
      until:d.until,artifactDigest:d.artifactDigest }};
    case 'model': return {kind:d.kind,provenance:'observation',data:{
      agent:token('agent',d.agent),requested:token('model',d.requested),actual:nullable('model',d.actual),
      version:nullable('modelVersion',d.version),provider:nullable('provider',d.provider),fallback:d.fallback }};
  }
}
