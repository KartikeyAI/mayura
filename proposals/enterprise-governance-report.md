# Mayura Enterprise Governance Toolkit · engineering handoff

Local change for review on `feature/enterprise-governance`, targeting `dev`. The isolated checkout started clean at `b05e90efbd679a6e72769b7a18b1eee86edca755`, the exact revision named by the brief. The enclosing checkout had unrelated work on an older branch and was left alone. No push, PR, merge, deployment, version change, live identity, model request or package publication.

## Review order

1. `30b9ca63` proposes the [architecture and threat model](enterprise-governance.md).
2. `34a8efa4` implements P0, including the executable and local refund example.
3. `7c744896` implements P1 context, history, verified-identity fixture, registered code phases and custody guide.
4. `47647a05` strengthens runtime receipt, source header and reconciliation checks, improves the example and adds failure tests.

## What the baseline supplied

The core authorizer already validates requests, makes bounded policy calls, produces content-limited observations, counts drops and supports flushing. Verified identities and RBAC already exist. The runtime records approvals and run-qualified receipts. The server already closes uncertain claims with a separate operator receipt. Workflow lifecycle v5 already writes an ordered log and migration facts. Its command journal deduplicates commands and its relay can redeliver several callback stages for one event. RunRecords has its own owner and sequence, including compaction. Operational records may carry raw content. The observability module already projects safe metadata, while observers and OTLP may lose deliveries. Code Mode already supports phase inspection. AggregateStore already provides conditional atomic updates on SQLite and PostgreSQL. The starter already supplies a versioned refund and fake services.

The new layer connects those capabilities through a trusted, bounded population and an independent evidence journal. It adds no execution hook by default. Applications opt in at the source boundary. Governance failures are reported to the integrating host or the existing audit delivery mechanism. They do not authorize, block, retry or reconcile an effect.

## Run locally

Use Node 24.14.1 and pnpm 10.17.1 at the feature checkout root. Install with the platform-specific optional packages for better-sqlite3 13.0.3 present. No install scripts were needed here. For a fully disconnected install, populate the pinned pnpm store beforehand and add `--offline` to install. The example and the built CLI require no network, credentials or running model. Choose a new private local directory for each run. This PowerShell sequence uses the store's actual UTC quarter.

```powershell
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
$run = node examples/governed-refund.mjs governance-demo | ConvertFrom-Json
$run.authorizationHistory | Format-Table occurred,operation,resource,effect,reason,policyVersion
$run.history | Format-Table position,event,reviewer,outcome,execution
$run | Select-Object period,payments,replayPayments,coverage
node packages/cli/dist/bin.js governance export --input ./governance-demo/snapshot.json --framework iso-42001 --period $run.period --output ./governance-demo/evidence
node packages/cli/dist/bin.js governance verify --input ./governance-demo/evidence
Get-Content ./governance-demo/evidence/summary.md
(Get-Content ./governance-demo/evidence/gaps.json -Raw | ConvertFrom-Json).issues | Group-Object reason
```

For other shells, [the guide](../docs/guides/enterprise-governance.md) gives the commands with a literal quarter. Use the quarter printed by the example. After export, move only the eight evidence files to the reviewer. Verification needs a copy of the built CLI or installed package, without the source database or even the initial snapshot. Keep the database, raw inputs and pseudonymization keys private. The demonstration keeps the random key in memory across a collector restart and actual database close/reopen. For another process the host must recover the key, version and source manifest independently.

### Sample observed run

The workflow requested approval at position 5, migrated at 7, recorded an opaque reviewer at 9, dispatched the approved step at 10, recorded successful execution at 11 and completed at 16. The independently instrumented payment count was one and replay count was zero. The separate inspection allowance and delete refusal do not prove any tool ran. The synthetic policy and agent are host declarations. The runtime rejection and uncertain tool outcome are independent scenarios.

```text
Coverage partial. Only registered sources are represented.
98 dated facts, 23 gaps, 2 undated facts.
Exception or reconciliation facts 8. Unknown outcome facts 1. Withheld result facts 0.
Undated facts include 2 withheld receipts. See gaps.json.
```

Verification returned `{"valid":true,"status":"partial","gaps":23,"events":98}` for this 2026-Q4 sample. Clock time, opaque IDs and delivery counts can vary between runs. The deliberately saturated audit sink, compaction, unknown versions, undated receipts and open window are visible. The two undated withheld receipts are excluded from dated totals. Multiple facts can represent one effect. Re-exporting a frozen snapshot is reproducible. Changing one byte or removing a file invalidates verification. Add `--fail-on-partial` to verification for exit 2 on this example. Normal valid or partial output exits 0. Invalid input exits 1.

## Change inventory

Paths are relative to the checkout. Governance implementation files are under [packages/governance/src](../packages/governance/src/). Tests are under [packages/governance/test](../packages/governance/test/).

| Files | Responsibility |
| --- | --- |
| `proposals/enterprise-governance.md`, this report | Decision, alternatives, threat model and review evidence |
| `packages/governance/package.json`, `tsconfig.json` there, root `tsconfig.json`, `pnpm-lock.yaml` | Private workspace references, pinned dependencies and build graph |
| `index.ts`, `schema.ts` | Explicit public API, bounded v1 wire types, identifiers, source and history consistency |
| `project.ts`, `registry.ts` | Narrow projections of operational facts and separate host context |
| `journal.ts`, `recorder.ts` | Idempotent per-stream storage, grants, scoped registration, source readers, capture and export |
| `bundle.ts` | Period selection, review questions, gap accounting, deterministic rendering and reconstruction |
| `governance.test.ts`, `context.test.ts` | SQLite, policy, relay, provenance, statuses, loss, isolation, effective history and RBAC |
| `cli.test.ts`, `synthetic-summary.txt`, `postgres.integration.test.ts` | Executable, golden excerpt, filesystem and real PostgreSQL parity |
| `packages/code-mode-workflows/test/durable-code-workflow.test.ts` | Exercises the real phase inspector after restart, with a missing phase and no second execution |
| `packages/cli/package.json`, `packages/cli/tsconfig.json` | Workspace reference for lazy command loading |
| `packages/cli/src/bin.ts`, `output.ts`, `files.ts`, `governance.ts` | Flag validation, help and exit codes, local path checks, bounded reads, private staging and manifest-last publication |
| `packages/mayura/package.json`, `packages/mayura/tsconfig.json`, `packages/mayura/src/governance.ts` | Generated facade for one additive subpath |
| `scripts/bundle-package.mjs`, `scripts/bundle-check.mjs` | Omit redundant inline JS map content only when the identical navigable source ships for governance or CLI. Exercise the installed import, help and both commands without optional peers. No size gate change |
| `compatibility/api-stability.json`, `compatibility/api-report.json` | Add the subpath and its declarations under the existing public stability policy |
| [examples/governed-refund.mjs](../examples/governed-refund.mjs) | Offline starter demonstration with injected failure, recovery, assertions and exclusive snapshot write |
| `docs/guides/enterprise-governance.md`, `authorization.md`, `durable-workflows.md`, `observability.md` | Operator guide and related entry links |
| `docs/reference/entry-points.md`, `docs/README.md`, `llms.txt`, `CHANGELOG.md` | Discoverability, generated documentation index and Unreleased entry |

## Requirement matrix

**Verified** means exercised locally within the boundary described. **Documented** identifies review or operational duties. **Pending** identifies evidence this implementation cannot supply. Test references below use G for [governance](../packages/governance/test/governance.test.ts), C for [context](../packages/governance/test/context.test.ts), F for [filesystem and CLI](../packages/governance/test/cli.test.ts), P for [PostgreSQL](../packages/governance/test/postgres.integration.test.ts), D for the refund demo run by F, and K for [Code Mode](../packages/code-mode-workflows/test/durable-code-workflow.test.ts).

| Brief | Status | Implementation and evidence |
| --- | --- | --- |
| Baseline and ADR | Verified locally, approval pending | Exact base, clean branch, pinned frozen installation and build. ADR first. No competing subsystem or current checkout drift |
| P0.1.1 Optional subpath | Verified | Private workspace, generated facade and installed single-package probe. Root SDK unchanged |
| P0.1.2 Portable API | Verified on available hosts | Host helpers, type-only runtime dependency, injected stores, no filesystem outside Node CLI/example. Edge build and consumers |
| P0.1.3 Versioned fact model | Verified | schema, project, bundle. Scoped IDs, origin, occurrence or null, capture, position, provenance and stable ordering. G, C |
| P0.1.4 Policy | Verified to producer fidelity | Core sink preserves effect, reason, optional rule and version. Actual exceptions and timeouts both yield unavailable. Unscopable requests refuse delivery. G, D |
| P0.1.4 Lifecycle approvals | Verified | Separate request digest, resolution identity, expiry node. No synthetic linkage or human rejection. G, D |
| P0.1.4 Runtime approvals | Verified | Explicit approved, rejected and expired decisions. Missing identity is visible. G, D |
| P0.1.4 Steps and migration | Verified | Intent, outcome, blocked and abandoned events, missing outcomes, definition identity and migration pair. G, D |
| P0.1.4 Execution and disclosure | Verified | All four execution states, independent disclosure, run-qualified child receipts and separate later reconciliation. G, C, D |
| P0.1.5 Privacy | Verified within host trust boundary | Plain-data validation, strict variants, controlled codes, keyed references. Accessor, prototype, oversized, raw-ID and sentinel tests G, C, F, D, K |
| P0.1.6 Authority | Verified | Host-verified actor and target scope, independent grants, audit permission, no recursive policy call. Reader denied export and forged declaration. Cross-project and cross-principal fixtures G, C |
| P0.2.1 Storage and population | Verified | Separate aggregate namespace, explicit trusted population only. SQLite and disposable PostgreSQL G, P, D |
| P0.2.2 Cursor and replay | Verified | Atomic versioned updates, bounded CAS, fingerprint omits recapture time. Divergence, race, relay replay and recovery G, P, D |
| P0.2.3 Paging and bounds | Verified | Separate lifecycle and RunRecords semantics. 0, 1,000 and 1,001 records, late arrivals, cancellation, invalid order, compaction, frozen bounds or explicit gaps. G, D |
| P0.2.4 Delivery | Verified | Wait for persistence, retain per-instance windows and counter baselines. Dropped, unknown, reset and observer loss. No inferred individual checks. G, D |
| P0.2.5 Gaps and custody | Verified and documented | Unsupported lifecycle positions become minimal gaps. Other validation failures stop collection. Guide covers missing history, remediation, backup, holds and erasure boundaries. G, D |
| P0.3 Authorized snapshot and CLI | Verified | Independent reader/exporter, trusted population, versioned input only. Built executable F and installed package probe |
| P0.3 Time, encoding and counts | Verified | Half-open UTC quarters, open-window warning, undated evidence, prior policy context, sorted UTF-8 LF, zero-byte empty streams. G, C, F |
| P0.3 Eight files | Verified | Manifest binds the seven fixed artifacts. Events, gaps, controls, tests, summary, inventory and policies are regenerated. Absent test and context data are explicitly unavailable. G, C, F |
| P0.3 Offline verification | Verified | Schema, scope, references, deterministic files, coverage, counts and hashes. Missing, extra, altered and rehashed inconsistent content rejected. Three machine outcomes. G, F |
| P0.3 Filesystem | Verified on Windows | Traversal, link, hard-link, remote, duplicate flags, no clobber, interrupted publication and cleanup. F. Parent must be trusted |
| P0.4 Mapping | Verified logic, references pending | Revision 1, candidate questions and duties in controls.json and guide. G checks all five missing on empty observation |
| A.6.2.8 | Pending standards review | Log reconstruction uses events and gaps. D exercises incomplete coverage |
| A.6.2.6 | Pending standards review | Review exception and reconciliation facts with collection loss. G, D |
| A.6.2.4 | Pending standards review | Explicit test declarations only, synthetic results separated. G |
| A.6.2.7 | Pending standards review | Inventory and effective policy evidence. C |
| A.6.2.5 | Pending standards review | Explicit deployment approval required. No inference from a refund. G, D |
| Demo 1 | Verified | Starter, fake gateway, human boundary, migration, stored step history and independent invocation count. D |
| Demo 2 | Verified | Failed second write, reopen, collection twice more, stable IDs, no tool replay. Tenant ID reuse in C. PostgreSQL restart in P |
| Demo 3 | Verified | Capability and business refusal, actual scripted rejection, allowance without execution, withheld success, uncertainty and synthetic investigation. D |
| Demo 4 | Verified | Saturated sink, compacted stream, partial export, changed or missing files, empty versus absent sources, UTC, cancellation. G, F, D |
| Demo 5 | Verified on fixtures | Sentinel scans of writes, snapshots, files, success and error paths. Synthetic summary excerpt only. G, C, F, D, K |
| P1.1 Inventory | Verified | Versioned agent declarations, team, tools, provider, purpose, usage, fallback, uncertainty, drift, supersession and retirement. registry and bundle, C |
| P1.2 Policy history | Verified | Append-only effective intervals, separate keys for approval, definition and policy, conflict and overlap checks, mid-quarter change, rollback and ambiguous or missing versions. C, G, D |
| P1.3 Identity | Verified locally | Existing serverIdentity and RBAC fixture, explicit delegation, read-only reviewer, separate exporter, denied cross-project access. C |
| P1.3 Code audit | Verified | Only registered run/phase pairs inspected. Missing phase surfaced. Absent timestamps remain unknown. No program or output exported. K |
| P1.4 Operator guide | Documented | Access, storage, loss monitoring, rotation, legal holds, restore, verification limits, incident handling and responsibilities |
| Integration and compatibility | Verified within checks below | Lockfile, facade, docs index, API stability and report, changelog, portable and packed probes. Maintainers must review the additive public contract |

## Security and architecture review before PR

The follow-up engineering review covered admission, host-owned identity, the projection allowlist, durable recovery, time-scoped evidence, offline verification, filesystem publication and package boundaries. The existing in-process trust assumptions still apply. This review provides no independent audit or standards certification.

- Source handles open behind capture admission. Authorization delivery and loss reports require the audit grant. Existing read and export checks remain separate.
- Conditional updates bind progress to the source sequence even across clock skew. Conflicting definitions at the same bound are refused. Version metadata survives a later read without a version map. Synchronize clocks before resuming a source with future timestamps.
- Compaction markers preserve missing ranges across quarter boundaries without contributing extra dated activity. Snapshot and verifier consistency checks cover discarded positions, stream counts and capture times. Counter resets between windows are visible.
- Policy matching walks effective intervals once after sorting. The CLI rejects ambiguous duplicate JSON members. Offline parsing bounds the number of lines before decoding individual facts.

The reviewed revision passed 25 governance tests plus nine durable Code Mode tests with local SQLite and disposable PostgreSQL. Build, test type checks, API report, docs, edge build, secret scan, version, facade and diff checks passed. The packed core passed all 76 entry points, 69 without optional peers, and both CLI operations. Its archive measured 5,520,303 compressed bytes, 23,875,307 unpacked bytes and 2,447 files. See the PR checks for the full matrix on the reviewed changes.

## Implementation verification log before the follow-up review

Local Windows, Node 24.14.1 and pnpm 10.17.1. Package resolution stayed offline. Database testing used in-memory and file-backed SQLite plus temporary, password-protected PostgreSQL clusters listening on loopback only. The clusters were stopped and removed. Counts overlap and must not be summed.

| Command | Observed result |
| --- | --- |
| `pnpm install --offline --frozen-lockfile --ignore-scripts`, `pnpm build` | Passed at baseline and with new workspace references. Existing Nuxt engine warning. Pinned workspace metadata only |
| `pnpm vitest run packages/governance` | 20 passed across all four files, including the PostgreSQL test with MAYURA_TEST_POSTGRES_URL set for the disposable cluster |
| Producer regression run | 67 passed across runtime approvals, authorization audit, server run records, approval reconciliation and durable code workflow |
| `pnpm check` | Final full rerun passed, including type checking. 425 test files passed, 71 skipped. 5,833 tests passed, 2,216 skipped |
| `node scripts/docs-index.mjs`, `pnpm docs:check` | Generated index for 186 pages. Docs checks passed on 225 files, 187 pages and 457 snippets |
| `node scripts/workspace-facade.mjs --check` | 79 generated files current |
| `node scripts/api-report.mjs --update`, `pnpm api:report` | Reviewed additions limited to governance. Final verification matched 182 entry points and 2,954 symbols |
| `pnpm edge:check` | 63 portable and 13 Node-only entry points, passed |
| `pnpm test:runtimes` | Node, workerd and Vercel Edge VM each passed 6/6. Bun and Deno skipped because the executables were unavailable. These are repository runtime probes, not full governance demos on each host |
| `pnpm test:bundle` | Passed all 106 extensions, strict installed consumers, standalone UI and core probes. This long sweep packed the P1 build before the final producer refinements. The final core archive was checked separately below |
| `pnpm test:bundle --core-only` | Repeated on the final implementation. 76 entry points with peers, 69 without, eight packed RAG cases and the installed governance smoke passed. Archive measured 5,516,581 compressed bytes, 23,861,606 unpacked bytes and 2,447 files |
| `pnpm test:consumer` | Passed isolated install, strict compilation, source mappings, execution, import boundaries and existing base-package gates |
| `pnpm test:starters` | All 12 starters passed the workspace and packed checks, including approval-workflow |
| `pnpm test:integration` | 933 passed, 1,725 skipped across optional fixtures. Only the disposable PostgreSQL service was provisioned. No parity claim for skipped backends |
| Built CLI and example | Ran the example, export and independent verify manually. F additionally covers nonzero exit on partial by request, invalid artifacts and interrupted publication |
| `git diff --check dev...HEAD` | Passed |

The first archive exceeded the unpacked size limit. Deduplication of identical source-map text fixed that without removing navigable sources. The first workspace sweep spanned edits to tests and previously loaded build output. It reported four governance assertion failures and five client/terminal timeouts. The client and terminal tests passed independently (87/87). The final full rerun used the finished build and enabled Windows Terminal Unicode detection for the existing prompt tests via a process-local WT_SESSION. It used the original timeout limits. No test was disabled or relaxed.

## Boundaries and remaining decisions

- Review the proposal, least-privilege integration and the new stable public contract before merging to dev. The existing policy treats additive public APIs as minor-release work. No release has been prepared here.
- The five Annex A identifiers and questions come from the supplied brief. No authorized copy of the standard was supplied for verification. All five remain **pending authorized review**. Applicability, risk, impact assessment, incident handling, legal obligations, review sufficiency and retention stay with the organization. This is engineering evidence only.
- Existing sources can omit facts. A timeout can race a write. Policy errors and timeouts can be indistinguishable. Unsupported lifecycle events produce gaps. Invalid or unsupported producer formats may stop the scan at the committed cursor. The host must investigate, retain loss intervals and re-collect accessible history. Unregistered sources cannot be discovered. Counters must be scoped to one dedicated authorizer instance. There is no global, transactionally consistent view.
- Policy matches are candidates by time and version. Use finite policy end times for succession. A previously declared open interval cannot be silently rewritten. Model identity, fallback and owner remain unknown when the host lacks evidence. No risk rating is inferred.
- Use a trusted manifest, actor boundary, clock and keyed pseudonymizer. Limit access even to sanitized data. Keep a separately authenticated copy of the manifest. Internal consistency cannot prove completeness, authorship or prevent a privileged rewrite.
- Respect the [operator guide](../docs/guides/enterprise-governance.md) limits, especially the 16 MiB cap, 128 sources, 6,000 facts per stream and 12,000 per snapshot. Rotate isolated partitions and retain keys for authorized replay. There is no per-record erasure API. The example shares one database for convenience. Use separate custody in production.
- Use a private existing local parent with hard-link support and restrictive permissions or ACLs. Cancellation cleans up owned files. After a process kill, quarantine incomplete directories and trust only a complete verified publication. Review Bun, Deno, other platforms and optional service lanes separately before release.
