import { createHmac, randomUUID } from 'node:crypto';
import { expect,it } from 'vitest';
import { createPostgresStore } from 'mayura/storage-postgres';
import { buildEvidenceBundle, createGovernanceRecorder, verifyEvidenceBundle } from 'mayura/governance';
import { sha256Hex } from 'mayura/core/host';
import { workflowHashMaterial } from 'mayura/storage-contracts';

const url = process.env['MAYURA_TEST_POSTGRES_URL'];
it.skipIf(!url)('persists cursor and facts atomically across PostgreSQL writers and a reopen',async()=>{
  const schema = 'gov_'+randomUUID().replaceAll('-','');
  const open = () => createPostgresStore({connectionString:url!,schema});
  const scope = {principalId:'pg-fixture',projectId:'p'};
  const key = randomUUID();
  let store = open();
  const collector = ()=>createGovernanceRecorder({scope,authority:{scope,actorId:'fixture',allow:['governance:capture','governance:read','governance:export']},
    sources:[{type:'lifecycle',instance:'one',runId:'refund',start:null}],store,lifecycleStore:store,
    keyVersion:'fixture',pseudonymize:value=>createHmac('sha256',key).update(value).digest('hex')});
  try {
    await store.initialize();
    const digest = 'b'.repeat(64);
    await store.create({scope:sha256Hex(workflowHashMaterial('mayura:scope:v1',scope)),id:'refund',idempotencyKey:'sample',
      definitionHash:digest,state:{format:5,definition:digest},events:[{type:'lifecycle.run.created',data:{}}]});
    await Promise.all([collector().collect(),collector().collect()]);
    await store.close();
    store = open();
    await store.initialize();
    await collector().collect();
    const s = await collector().snapshot();
    expect(s.events).toHaveLength(1);
    expect(s.sources[0]?.cursor).toBe(1);
    const at = new Date(s.asOf);
    const period = at.getUTCFullYear()+'-Q'+(1+Math.floor(at.getUTCMonth()/3));
    expect(verifyEvidenceBundle(buildEvidenceBundle(s,{framework:'iso-42001',period}))).toMatchObject({valid:true,events:1});
  } finally { await store.close(); }
});
