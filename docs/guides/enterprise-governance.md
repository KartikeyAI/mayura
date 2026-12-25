---
title: "Mayura Enterprise Governance Toolkit"
description: "Collect scoped evidence from durable workflows, inspect it after restart and verify an offline review package."
---

Use `mayura/governance` when reviewers need to reconstruct decisions, approvals and effects without access to the operational database. Everything is opt-in. Nothing installs an observer, opens a database or reads credentials at import. The toolkit supports engineering review for an organization implementing ISO/IEC 42001:2023. It cannot determine applicability, compliance, certification or audit outcomes.

## Run the refund example

From a repository checkout with Node 24.14.1 and pnpm 10.17.1, use an unused directory under a private, trusted local parent. Use a working better-sqlite3 native binding for your Node ABI. As with the approval starter, the database is operational data. Never send it to reviewers.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
node examples/governed-refund.mjs governance-demo
node packages/cli/dist/bin.js governance export --input ./governance-demo/snapshot.json --framework iso-42001 --period 2026-Q4 --output ./governance-demo/evidence
node packages/cli/dist/bin.js governance verify --input ./governance-demo/evidence
```

Use the quarter printed by the example in place of `2026-Q4`. SQLite timestamps come from the real store. The workflow deadline clock is fixed. The example uses a fake identity and gateway, the starter's v1 and v2 definitions, a real migration and a separate scripted agent rejection. The collector loses a write, closes SQLite, reopens it and resumes twice. It checks the payment counter independently. It also supplies synthetic compaction data and a separate operator reconciliation fixture. No live model or payment service is used.

Sample synthetic review excerpt:

```text
Coverage partial. Only registered sources are represented.
- approval 1
- migration 1
- reconciliation 1
- run 2
These checks establish internal consistency only. No certification or compliance conclusion.
```

Inspect the redacted approval subject and step outcome in the program output. Match the opaque source and position to events.ndjson. Only a trusted host with the key can compare a reference to a known identity. A request digest, resolution actor and expiry node are separate facts. Do not infer an approval cycle across migration, retries or missing events. A step dispatch expresses intent. A completed step can omit the outcome. A successful effect can have withheld disclosure. A reconciliation describes later operator evidence and leaves the original unknown outcome intact.

## Trusted capture and export

```ts
import { createGovernanceRecorder, createGovernanceSnapshot, buildEvidenceBundle,
  verifyEvidenceBundle, type GovernanceOptions } from 'mayura/governance';

export async function review(capture: GovernanceOptions, exporter: GovernanceOptions) {
  await createGovernanceRecorder(capture).collect();
  const reader = createGovernanceRecorder(exporter);
  const history = await reader.inspect();
  const frozen = await createGovernanceSnapshot(reader);
  const files = buildEvidenceBundle(frozen, { framework: 'iso-42001', period: '2026-Q4' });
  return { history, files, verification: verifyEvidenceBundle(files) };
}
```

Both options come from trusted application code. Bind the verified operator and **target** principal/project independently. Grant `governance:capture` to the collector, `governance:read` for inspection and both read and `governance:export` for a snapshot. Reading discloses sensitive metadata. An authorized reader can copy what they see. Never pass the recorder, permissions, store or key to tools, model output or request handlers as user data. Recheck operator authorization and expiry before creating a short-lived recorder. Formatters are offline functions and have no authentication mechanism.

Initialize a dedicated AggregateStore for governance and bind an authorized lifecycleStore or runs adapter separately. Supply a trusted `pseudonymize(material)` that returns a lowercase 64-digit hex HMAC-SHA-256 with a scope-specific secret held separately. Never use a plain hash of a name. The toolkit domain-separates the scope, key version, identifier class and value. Keep stable keys for replay. Keep re-identification access separate from review. Pseudonyms and timestamps are sensitive.

Persist your own authorized manifest. Register a unique instance with its observation start (or null) and each run ID before collecting, then rebuild the recorder with the augmented manifest. Supply definition digest/version pairs from reviewed definitions. Unknown versions remain null. Only registered sources appear. Omitting a run hides it from this collector, so independently compare the population to submission records. The toolkit has no cross-tenant listing. Use the lifecycle log for workflow facts, never the command journal. The server RunRecords adapter uses its canonical owner and a separate sequence, including compaction ranges. Pass trusted persisted RunRecording facts to recording with a terminal time or null. Child receipts retain the child run. A call ID alone cannot identify an effect.

Use a dedicated authorizer per scope and process lifetime with `authz:evaluate`, `authz:audit` and the recorder's `auditSink(instance)`. Also grant the recorder `authz:audit`. Take a baseline with `auditSnapshot()`, call `flushAudit()` before the closing snapshot and pass both counts and UTC bounds to `delivery`. Use a new instance after a restart. Never submit multi-tenant counters. A timeout can race persistence. No decision can be recovered from missing delivery. Some local refusals precede evaluation, some report a controlled denial reason, and policy errors and timeouts can both be unavailable. A null request or conflicting scope is refused. A policy allowance proves no execution. Report known observer drops with `loss`. See [authorization](authorization.md), [observability](observability.md) and [durable workflows](durable-workflows.md).

## Offline format and limits

Version 1 uses UTF-8, sorted object keys, compact JSON, LF termination and zero bytes for an empty NDJSON stream. Sort by opaque source then stream position, capture time and stable ID. Cross-stream order conveys no causality. Snapshot time sets the cut. Quarters use occurrence time, UTC start inclusive and next quarter exclusive. Undated evidence is listed in gaps.json outside the period totals. Counter windows can cross the cut. Per-source cursors and high-water marks do not constitute one transaction across streams.

Expect at most 128 registered sources, 1,000 records per page, 32 pages per scan, eight concurrent operations per recorder, eight CAS attempts, 6,000 records per partition stream, 12,000 per snapshot and 16 MiB for input and combined output. Byte, node and adapter limits may bind sooner. Rotate before exhausting them. Cancellation stops further work at checkpoints. A write already handed to the store may commit. Resume with identical registrations, keys and input. A conflict requires investigation.

The manifest lists digests and sizes for seven files. Review events.ndjson, gaps.json, tests.json, controls.json, inventory.json, policies.ndjson and summary.md. Verification reconstructs canonical files. A matching manifest does not prove origin, completeness or honesty. A writer can replace all files. Retain an authenticated manifest separately. The CLI never loads a project or opens a database. It requires an existing trusted parent on a local filesystem supporting hard links. Use private permissions or Windows ACLs and prevent concurrent directory mutation. Publication uses a new directory, with manifest last. Protect the initial snapshot just like the export. Possession grants offline access.

Exit 0 covers valid and partial results. Inspect JSON status `valid` (no known gaps in the declared scope) or `partial`. Use `--fail-on-partial` for exit 2. Invalid files and errors exit 1. Validate the trusted manifest even when exit is zero.

## Review questions

Candidate mapping revision 1 for ISO/IEC 42001:2023 is pending authorized review. Canonical questions and selectors ship in controls.json. No control is assumed applicable. A present artifact never establishes effectiveness.

| Candidate | Review | Organization action |
| --- | --- | --- |
| A.6.2.8 | Reconstruct actions from events and gaps | Define logging coverage, retention and protection |
| A.6.2.6 | Investigate failed, unknown and reconciled effects | Own thresholds, incidents and support |
| A.6.2.4 | Check actual supplied results and revisions | Validate acceptance criteria and deployment |
| A.6.2.7 | Check technical inventory and policy history | Determine audience and sufficiency |
| A.6.2.5 | Require explicit host deployment evidence | Verify deployment authority separately from refund approval |

## Troubleshooting

- **Missing history** — check both scope fields, source instance, run registration, read access and backup integrity. Recollect after restoring access. Never replay a payment.
- **Partial** — read the reason and next action in gaps.json. An open quarter, unknown observation window or missing bounds must remain visible. Telemetry loss cannot be repaired by counting callbacks.
- **Invalid** — check format version, permissions, size, link ancestry and the exact file set. Quarantine changed bundles and compare to the trusted manifest. Use a new directory for every attempt.
- **Collection unavailable** — alert the operator, record the affected interval, restore from backups and replay durable sources. This does not block or retry agent effects. A fail-closed execution gate would need a separate security design.
