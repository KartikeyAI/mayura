import { sha256Hex, utf8ByteLength } from '@mayura/core/host';
import { canonical, check, header, limit, parse, plain, validate, type GovernanceEvent, type GovernanceSnapshot } from './schema.js';

export const evidenceFiles = Object.freeze(['manifest.json','events.ndjson','gaps.json','controls.json','tests.json',
  'summary.md','inventory.json','policies.ndjson'] as const);
export type EvidenceBundle = Readonly<Record<typeof evidenceFiles[number],string>>;
export type EvidenceVerification = { status:'valid'|'partial'; valid:true; gaps:number; events:number } |
  { status:'invalid'; valid:false };
export interface ReviewOptions { readonly framework:'iso-42001'; readonly period:string }

const checks = {
  compaction:'Recover the indicated range from protected backups.',
  unsupported:'Review the source version and add a reviewed projection.',
  observer_loss:'Check observer drops against durable history.',
  missing_history:'Restore source access and resume after the last committed cursor.',
  unknown_baseline:'Retain the instance baseline at startup.',
  reset:'Register a new instance at each counter reset.',
  unobserved:'Obtain the missing observation interval.',
  truncated:'Continue collection until the source bound is reached.',
  missing_outcome:'Check the original step and provider outcome.',
  unavailable:'Restore the collector and confirm custody.',
  undated:'Verify occurrence time at the producer before attributing a period.',
  open_period:'Repeat after the quarter closes.',
  window:'Obtain the remaining part of the quarter.',
  missing_source:'Check the authorized population and source registration.',
  unbounded:'Obtain an authoritative high-water mark.',
  delivery_loss:'Compare delivery counters with retained observations. A timeout can race persistence.',
  in_flight:'Flush deliveries and check the sink again.',
  unknown_policy:'Review effective policy and version records.',
  missing_phase:'Check the registered phase and the durable code audit store.',
  missing_owner:'Assign an accountable team and retain its reference.',
  unknown_version:'Check version metadata at the deployment or provider.',
  model_drift:'Compare actual use with the deployment effective at invocation.',
  unregistered_agent:'Review registration, retirement and the observed agent.',
  missing_identity:'Check the verified actor at the producer.'
} as const;
type Issue = keyof typeof checks;
function quarter(options: ReviewOptions) {
  const o = plain(options,256) as unknown as ReviewOptions;
  check(o && o.framework === 'iso-42001' && Object.keys(o).length === 2
    && typeof o.period === 'string' && /^[1-9]\d{3}-Q[1-4]$/.test(o.period));
  const year = Number(o.period.slice(0,4)), month = (Number(o.period.at(-1))-1)*3;
  check(year < 9999);
  return {period:o.period,start:new Date(Date.UTC(year,month,1)).toISOString(),end:new Date(Date.UTC(year,month+3,1)).toISOString()};
}
const line = (value:unknown) => canonical(value)+'\n';
const ndjson = (rows:unknown[]) => rows.map(line).join('');
const compare = (a:string,b:string) => a === b ? 0 : a < b ? -1 : 1;
const isException = (e:GovernanceEvent) => e.kind === 'reconciliation' ||
  ('execution' in e.data && ['failed','unknown'].includes(e.data.execution ?? '')) ||
  ('outcome' in e.data && ['failed','outcome_unknown','blocked'].includes(e.data.outcome ?? '')) ||
  (e.kind === 'lifecycle' && ['lifecycle.step.abandoned','lifecycle.step.blocked','lifecycle.step.failed'].includes(e.data.event));

// Candidate associations. No assertion of applicability, conformance or operating effectiveness.
function controls(events:GovernanceEvent[],partial:boolean,inventory:boolean,policies:boolean) {
  const observed = (available:boolean) => !available ? 'missing' : partial ? 'partial' : 'observed';
  return { edition:'ISO/IEC 42001:2023', revision:1, review:'pending_authorized_review', associations:[
    {id:'A.6.2.8',question:'Which actions can we reconstruct?', files:['events.ndjson','gaps.json'],
      status:observed(events.some(e=>e.kind === 'receipt' || e.kind === 'lifecycle' || e.kind === 'runtime')),
      limitation:'Intent does not establish execution.', responsibility:'Specify logging, protection and retention.'},
    {id:'A.6.2.6',question:'Which failures or unsettled effects need investigation?', files:['events.ndjson','gaps.json'],
      status:observed(events.some(isException) || partial), limitation:'Absence of failures cannot establish successful monitoring.',
      responsibility:'Set thresholds, investigate incidents and reconcile with providers.'},
    {id:'A.6.2.4',question:'Which behaviors have test results?', files:['tests.json'],
      status:observed(events.some(e=>e.kind === 'test')), limitation:'Synthetic results cannot establish production behavior.',
      responsibility:'Check revision and environment against acceptance criteria.'},
    {id:'A.6.2.7',question:'Which technical records are available?', files:['inventory.json','policies.ndjson'],
      status:inventory && policies ? observed(true) : inventory || policies ? 'partial':'missing',limitation:'Declarations are supplied by the host.',responsibility:'Review documentation and control distribution.'},
    {id:'A.6.2.5',question:'Which deployment did a reviewer approve?',files:['events.ndjson'],selector:'deployment',
      status:observed(events.some(e=>e.kind === 'deployment')), limitation:'Workflow approvals establish no deployment authority.',
      responsibility:'Validate the deployment and its approval independently.'}
  ]};
}

function render(s:GovernanceSnapshot, options:ReviewOptions): EvidenceBundle {
  const {events:all,...provenance} = s;
  const {period,start,end} = quarter(options);
  const issues: {source:string|null; reason:Issue; from:number|null; to:number|null; next:string; effect:string}[] = [];
  const gap = (source:string|null,reason:Issue,from:number|null=null,to:number|null=null) =>
    issues.push({source,reason,from,to,next:checks[reason],effect:'Coverage or interpretation is incomplete.'});
  if (s.asOf < end) gap(null,'open_period');
  if (!s.sources.length) gap(null,'missing_source');
  const events:GovernanceEvent[] = [], undated:GovernanceEvent[] = [], windows:GovernanceEvent[] = [];
  const ordered = [...all].sort((a,b)=>compare(a.source,b.source) || (a.position ?? 0)-(b.position ?? 0)
    || compare(a.captured,b.captured) || compare(a.id,b.id));
  const selected = ordered.filter(e=>e.occurred === null || (e.occurred >= start && e.occurred < end)
    || (e.kind === 'delivery' && e.data.start < end && e.occurred >= start)
    // The marker is dated, but the discarded run events have no individual timestamps.
    // Keep the range as coverage context even when the marker is outside this quarter.
    || (e.kind === 'gap' && e.data.reason === 'compaction'));
  for (const b of s.sources.sort((a,b)=>compare(a.source,b.source))) {
    for (const issue of b.issues) gap(b.source,issue);
    if (!b.start || b.start > start || !b.end || b.end < end) gap(b.source,'window');
    if (b.highWater === null) gap(b.source,'unbounded');
    else if (b.cursor < b.highWater) gap(b.source,'truncated',b.cursor+1,b.highWater);
    if (b.type === 'authorization') {
      let next = start;
      const deliveries = selected.filter(e=>e.kind === 'delivery').filter(e=>e.source === b.source)
        .sort((a,b)=>compare(a.data.start,b.data.start) || compare(a.occurred!,b.occurred!));
      let previous:typeof deliveries[number] | undefined;
      for (const e of deliveries) {
        if (!e.occurred) continue;
        if (e.data.start > next) gap(b.source,'unobserved');
        if (e.occurred > next) next = e.occurred;
        const {baseline:before,end:after} = e.data;
        const decreased = (a:typeof after,b:typeof after) =>
          Object.entries(a).some(([k,v])=>k !== 'inFlight' && b[k as keyof typeof b] < v);
        if (!before) gap(b.source,'unknown_baseline');
        else if (decreased(before,after) || (previous && previous.occurred! <= e.data.start && decreased(previous.data.end,before)))
          gap(b.source,'reset');
        if (!previous || previous.occurred! <= e.occurred) previous = e;
        if (after.inFlight || before?.inFlight) gap(b.source,'in_flight');
        if (['failed','timedOut','dropped','cancelled'].some(k=>after[k as keyof typeof after] > (before?.[k as keyof typeof after] ?? 0)))
          gap(b.source,'delivery_loss');
      }
      if (next < end) gap(b.source,'unobserved');
    }
  }
  for (const e of selected) {
    if (e.occurred === null) { undated.push(e); gap(e.source,'undated',e.position,e.position); }
    else if (e.occurred < start || e.occurred >= end) windows.push(e);
    else events.push(e);
    if (e.kind === 'gap') gap(e.source,e.data.reason,e.data.from,e.data.to);
    if (e.kind === 'lifecycle' && e.data.event === 'lifecycle.step.completed' && !e.data.outcome)
      gap(e.source,'missing_outcome',e.position,e.position);
    if (e.kind === 'runtime' && e.data.event === 'tool.completed' && !e.data.execution)
      gap(e.source,'missing_outcome',e.position,e.position);
    if (e.kind === 'approval' && e.data.decision !== 'expired' && !e.subject) gap(e.source,'missing_identity');
  }
  // Materialize only the last declaration per agent entering the quarter and effective policies.
  // Keep these contextual records out of the in-period event and change totals.
  const chronological = [...ordered].filter(e=>e.occurred && e.occurred < end)
    .sort((a,b)=>compare(a.occurred!,b.occurred!) || Number(b.kind==='inventory')-Number(a.kind==='inventory') || compare(a.id,b.id));
  const policies = chronological.filter(e=>e.kind === 'policy').filter(e=>!e.data.until || e.data.until > start);
  const inventory = chronological.filter(e=>e.kind === 'inventory');
  const earlier = new Map<string,typeof inventory[number]>();
  const current = new Map<string,typeof inventory[number]>();
  const uses:GovernanceEvent[] = [];
  for (const row of chronological) {
    if (row.kind === 'inventory') {
      current.set(row.data.agent,row);
      if (row.occurred! < start) earlier.set(row.data.agent,row);
    } else if (row.kind === 'model' && row.occurred! >= start) {
      uses.push(row);
      const d = row.data;
      const active = current.get(d.agent)?.data;
      if (!active || active.state === 'retired') gap(row.source,'unregistered_agent');
      else if ((d.actual && d.actual !== active.model) || (d.provider && d.provider !== active.provider)
        || (d.version && active.modelVersion && d.version !== active.modelVersion)) gap(row.source,'model_drift');
      if (!d.actual || !d.version) gap(row.source,'unknown_version');
    }
  }
  const declarations = [...earlier.values(),...inventory.filter(e=>e.occurred! >= start)];
  for (const e of declarations) {
    if (!e.data.team) gap(e.source,'missing_owner');
    if (!e.data.modelVersion) gap(e.source,'unknown_version');
  }
  // No policy ID is present in the core audit contract. A version match is a candidate only.
  // Sweep half-open intervals once. Many policy authorities may reuse a version
  // string, so a per-decision scan could become quadratic within a single snapshot.
  const versions = new Map<string,number>();
  const expiring = policies.filter(p=>p.data.until).sort((a,b)=>compare(a.data.until!,b.data.until!));
  let opened = 0, closed = 0;
  function adjust(version:string,delta:number) {
    versions.set(version,(versions.get(version) ?? 0)+delta);
  }
  for (const e of chronological) {
    if (e.kind !== 'authorization' || e.occurred! < start) continue;
    while (opened < policies.length && policies[opened]!.occurred! <= e.occurred!)
      adjust(policies[opened++]!.data.version,1);
    while (closed < expiring.length && expiring[closed]!.data.until! <= e.occurred!)
      adjust(expiring[closed++]!.data.version,-1);
    if (versions.get(e.data.policyVersion) !== 1) gap(e.source,'unknown_policy');
  }
  for (const e of events) {
    if (e.kind === 'runtime' && (e.data.event === 'model.completed' || e.data.event === 'model.started')) {
      uses.push(e);
      if (e.data.event === 'model.completed') gap(e.source,'unknown_version',e.position,e.position);
    }
  }
  const inventoryStatus = declarations.length ? 'supplied':'unavailable';
  const policyStatus = policies.length ? 'supplied':'unavailable';
  const tests = events.filter(e=>e.kind === 'test');
  const counts = {events:events.length,gaps:issues.length,undated:undated.length,tests:tests.length,
    exceptions:events.filter(isException).length, withheld:events.filter(e=>'disclosure' in e.data && e.data.disclosure === 'withheld').length,
    unknown:events.filter(e=>('outcome' in e.data && e.data.outcome === 'outcome_unknown') ||
      ('execution' in e.data && e.data.execution === 'unknown')).length};
  const coverage = issues.length ? 'partial' : 'no_known_gaps_in_declared_scope';
  const files = {
    'events.ndjson':ndjson(events),'gaps.json':line({issues,undated,windows}),
    'tests.json':line({status:tests.length ? 'supplied':'unavailable',synthetic:tests.filter(e=>e.data.synthetic),
      other:tests.filter(e=>!e.data.synthetic)}),
    'controls.json':line(controls(events,!!issues.length,!!declarations.length,!!policies.length)),
    'inventory.json':line({status:inventoryStatus,prior:[...earlier.values()],
      changes:inventory.filter(e=>e.occurred! >= start),latest:[...current.values()].map(e=>e.id),uses}),
    'policies.ndjson':ndjson(policies.map(event=>({context:event.occurred! < start,event}))),
    'summary.md':[
      '# Governance review', '', 'Scope '+s.scope+' for '+period+' as of '+s.asOf+'.',
      'Coverage '+coverage+'. Only registered sources are represented.',
      counts.events+' dated facts, '+counts.gaps+' gaps, '+counts.undated+' undated facts.',
      'Exception or reconciliation facts '+counts.exceptions+'. Unknown outcome facts '+counts.unknown+'. Withheld result facts '+counts.withheld+'.',
      ...[...new Set(events.map(e=>e.kind))].sort().map(k=>'- '+k+' '+events.filter(e=>e.kind===k).length),
      '', ...undated.length ? ['Undated facts include '+undated.filter(e=>e.kind==='receipt' && e.data.disclosure==='withheld').length+' withheld receipts. See gaps.json.'] : [],
      'Review gaps.json and controls.json. Check policy, approvals, actual effects, retention and applicability independently.',
      'Run mayura governance verify --input ./evidence and compare the manifest with a separately trusted copy.',
      'These checks establish internal consistency only. No certification or compliance conclusion.',''
    ].join('\n')
  };
  const manifest = {format:1,tool:'mayura/governance-v1',framework:'iso-42001',mapping:1,redaction:'opaque-v1',
    period,start,end,provenance,counts,coverage,inventory:inventoryStatus,policies:policyStatus,
    limitations:['registered_sources_only','per_source_bounds','unsigned_manifest','no_compliance_assessment'],
    files:Object.fromEntries(Object.entries(files).map(([key,value])=>[key,{sha256:sha256Hex(value),bytes:utf8ByteLength(value)}]))};
  const bundle = {'manifest.json':line(manifest),...files};
  check(Object.values(bundle).reduce((n,v)=>n+utf8ByteLength(v),0)<=limit);
  return Object.freeze(bundle);
}

/** Build from an already authorized snapshot. No calls to services or application code. */
export function buildEvidenceBundle(input:unknown,options:ReviewOptions):EvidenceBundle {
  return render(validate(input),options);
}
function decode(s:string) {
  return plain(JSON.parse(s));
}
/** Verify by reconstructing every canonical byte, including the derived review map and manifest. */
export function verifyEvidenceBundle(input:unknown):EvidenceVerification {
  try {
    const files = plain(input,limit*3) as unknown as EvidenceBundle;
    check(Object.keys(files).length === evidenceFiles.length && evidenceFiles.every(k=>typeof files[k] === 'string')
      && Object.values(files).reduce((n,v)=>n+utf8ByteLength(v),0)<=limit);
    const m = decode(files['manifest.json']) as unknown as {provenance:unknown;period:string;counts:{gaps:number;events:number}};
    const context = parse(header,m.provenance);
    const g = decode(files['gaps.json']) as unknown as {undated:GovernanceEvent[];windows:GovernanceEvent[]};
    const lines = files['events.ndjson'].split('\n',12002);
    check(lines.length <= 12001 && lines.pop() === '');
    check(Array.isArray(g.undated) && Array.isArray(g.windows));
    const inventory = decode(files['inventory.json']) as unknown as {prior:GovernanceEvent[]};
    const policies = files['policies.ndjson'].split('\n',12002);
    check(policies.length <= 12001 && policies.pop() === '' && Array.isArray(inventory.prior));
    const prior = policies.map(s=>decode(s) as unknown as {context:boolean;event:GovernanceEvent})
      .filter(p=>p.context).map(p=>p.event);
    check(lines.length + g.undated.length + g.windows.length + inventory.prior.length + prior.length <= 12000);
    const events = [...lines.map(decode),...g.undated,...g.windows,...inventory.prior,...prior];
    const safe = validate({...context,events},true);
    const expected = render(safe,{framework:'iso-42001',period:m.period});
    check(evidenceFiles.every(k=>expected[k] === files[k]));
    return {valid:true,status:m.counts.gaps ? 'partial':'valid',gaps:m.counts.gaps,events:m.counts.events};
  } catch { return {valid:false,status:'invalid'}; }
}
