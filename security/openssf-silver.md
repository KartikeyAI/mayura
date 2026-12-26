# OpenSSF Silver readiness

26 December 2026 · [dev baseline ac0c9c78](https://github.com/mayurajs/mayura/commit/ac0c9c7868fc9701a50efe46af8a7389e5ff6ff9) · [official Silver criteria](https://www.bestpractices.dev/en/criteria/1?details=true)

The [public project](https://www.bestpractices.dev/en/projects/18731/silver) recorded 99% Passing and
13% Silver on the assessment date. These are application progress figures. Neither badge has been earned.
This review covers 44 mandatory, 10 recommended and one suggested criterion. It does not submit any answers.

**Priority decisions**

1. Close the [Passing review](openssf-mandatory-review.md) for the 60-day rule. Track first disclosure,
   applicability and verified fixed releases for affected configurations, including shipped starters.
   An updated dev lockfile cannot establish when users received a fix.
2. Verify access continuity and publish who is responsible for project decisions. Approve a dated roadmap
   and a signing and verification procedure covering both source and distribution artifacts.
3. Measure across clean builds, reconcile every bug against its regression test and extend the source
   coverage measurement to other shipped code. Review network and validation boundaries per adapter.

**How to read the table.** Evidence identifies a supporting implementation or record. PR means the control
is introduced here and still needs integration. Partial identifies limited coverage. Verify needs additional
evidence. Gap identifies a missing requirement. N/A is a proposed exclusion with a reason. These local labels
do not replace the issuer's decisions. Source links refer to the reviewed tree unless explicitly pinned.

| Criterion | Level | Finding | Evidence or next action |
| --- | --- | --- | --- |
| `achieve_passing` | Must | Gap | [Project 18731](https://www.bestpractices.dev/en/projects/18731/passing) is at 99%. Resolve the 60-day release question before claiming Passing. |
| `contribution_requirements` | Must | Evidence | [Contribution requirements](../CONTRIBUTING.md) cover proposed changes, tests, documentation and review. |
| `dco` | Should | Gap | Apache-2.0 submission terms exist. No project-wide sign-off or equivalent authorization attestation was established. Decide the policy before requiring sign-offs. |
| `governance` | Must | Evidence | [Governance](../GOVERNANCE.md) identifies the final decision maker and review process. This change clarifies escalation. |
| `code_of_conduct` | Must | Evidence | [Code of conduct](../CODE_OF_CONDUCT.md) is published at the repository root. |
| `roles_responsibilities` | Must | Partial | [Governance](../GOVERNANCE.md) defines duties. Map the actual holders to public identities with their consent. Private access settings alone do not do this. |
| `access_continuity` | Must | Verify | [Continuity review](../GOVERNANCE.md#release-and-continuity-review) now describes a drill. Demonstrate issue management, merging and publishing within seven days after losing any one individual. |
| `bus_factor` | Should | Verify | Confirm at least two people can independently maintain the project. Commit counts do not establish competence or authority. |
| `documentation_roadmap` | Must | Partial | [Roadmap](../site/src/routes/roadmap/index.tsx) describes product direction. Obtain maintainer agreement on at least twelve months of plans and explicit exclusions. |
| `documentation_architecture` | Must | Evidence | [System boundaries](assurance-case.md#system-and-trust-boundaries), [runtime](../docs/concepts/runtime.md) and [workflows](../docs/concepts/workflows.md) describe component relationships and persistence. |
| `documentation_security` | Must | Evidence | [Security contract](../docs/project/security.md) and [assurance case](assurance-case.md) document limits, host trust and deployment responsibilities. |
| `documentation_quick_start` | Must | Evidence | [Quickstart](../docs/quickstart.md) gives users a runnable first agent. |
| `documentation_current` | Must | Partial | [CI](../.github/workflows/ci.yml) checks snippets, generated indices and site links. This PR corrects stale governance and CI instructions. Reconcile release examples with shipped versions at promotion. |
| `documentation_achievements` | Must | Verify | [Publication duty](../GOVERNANCE.md#release-and-continuity-review) now specifies the owner and 48-hour deadline. Verify actual issuer links after recognition. |
| `accessibility_best_practices` | Should | Verify | Check keyboard, contrast, alternatives and assistive technology on the site, inspector and UI. No project-wide assessment retained. |
| `internationalization` | Should | Verify | Review user-visible strings and locale handling across CLI, UI and site. Translation readiness is unverified. |
| `sites_password_security` | Must | Evidence | [Site build](../.github/workflows/site.yml) publishes static content. User accounts for contribution and distribution belong to GitHub and npm. No Mayura site password store identified. |
| `maintenance_or_update` | Must | Evidence | [Support](../SUPPORT.md), [versioning](../docs/project/versioning.md) and [release notes](../CHANGELOG.md) describe the supported line and upgrade path. Review migrations on breaking changes. |
| `report_tracker` | Must | Evidence | [GitHub Issues](https://github.com/mayurajs/mayura/issues) tracks individual public bugs. Keep sensitive reports private. |
| `vulnerability_report_credit` | Must | Verify | [Reporting policy](../SECURITY.md) provides for coordinated credit. Check the full previous twelve months for resolved reports, anonymity requests and public acknowledgements. Six months of intake is insufficient. |
| `vulnerability_response_process` | Must | Evidence | [Response and disclosure](../SECURITY.md#response-and-disclosure) sets acknowledgement, triage, remediation and disclosure responsibilities. |
| `coding_standards` | Must | PR | [Style rules](../CONTRIBUTING.md#typescript-and-javascript-style) specify [EditorConfig](../.editorconfig) and [strict compiler settings](../tsconfig.base.json) for contributors. |
| `coding_standards_enforced` | Must | PR | [Style check](../scripts/source-style.mjs) checks tracked JS and TS in both CI routes. [Tests](../scripts/source-style.test.mjs) cover invalid encoding and layout. Compiler checks remain in full qualification. |
| `build_standard_variables` | Must | N/A | The project builds JS, declarations and web assets. It does not build its own native binaries. Third-party native drivers have separate build systems. |
| `build_preserve_debug` | Should | Evidence | [TypeScript](../tsconfig.base.json) emits source and declaration maps with inline sources. [Bundling](../scripts/bundle-package.mjs) retains navigation data. |
| `build_non_recursive` | Must | Evidence | The root [build](../package.json) uses a [project reference graph](../tsconfig.json) and a separate UI stylesheet step. No recursive cross-dependent Make builds. |
| `build_repeatable` | Must | Verify | [Artifact verification](../scripts/release-artifact-check.mjs) records hashes for one build. Compare every output from two independent clean builds with identical inputs and tools. |
| `installation_common` | Must | Evidence | [Quickstart](../docs/quickstart.md) uses the standard package manager. Use npm uninstall mayura to remove it. |
| `installation_standard_variables` | Must | Evidence | The [package builder](../scripts/bundle-package.mjs) prepares npm artifacts. Installation destinations follow the package manager's project and prefix conventions. |
| `installation_development_quick` | Must | Evidence | [Local setup](../CONTRIBUTING.md#local-development) specifies Node, pnpm, frozen installation, build and tests. External service fixtures require separate setup. |
| `external_dependencies` | Must | Evidence | [Manifest](../package.json), [lockfile](../pnpm-lock.yaml) and [site lockfile](../site/pnpm-lock.yaml) provide machine-readable dependencies. |
| `dependency_monitoring` | Must | Partial | [Dependabot](../.github/dependabot.yml) and [production audit](../scripts/production-audit.mjs) cover published profiles and embedded assets. Reconcile vulnerable ranges in shipped starters and consumer overrides separately. |
| `updateable_reused_components` | Must | Evidence | [Workspace manifests and overrides](../pnpm-workspace.yaml) identify third-party components. [Inspector checks](../scripts/inspector-bundle.mjs) validate regenerated embedded assets. Existing generated apps need independent updates. |
| `interfaces_current` | Should | Verify | Review deprecated SDK calls across supported versions. A package deprecation warning alone cannot determine use of obsolete interfaces. |
| `automated_integration_testing` | Must | Evidence | [Qualification](../.github/workflows/ci.yml) runs on dev and main pushes with reporting. Site and docs changes have a lighter route. [This push](https://github.com/mayurajs/mayura/actions/runs/51924726472) had an unassigned macOS shard and a failed gate. |
| `regression_tests_added50` | Must | Verify | See the [six-month sample](#regression-evidence). Require individual bug-to-test mapping and reconcile fixes outside conventional commit messages. |
| `test_statement_coverage80` | Must | Gap | [Measured statement coverage](#coverage) is 73.93%. The strict check fails at this revision. |
| `test_policy_mandated` | Must | PR | [Change requirements](../CONTRIBUTING.md#change-requirements) explicitly require automated tests with every major feature. |
| `tests_documented_added` | Must | PR | [PR template](../.github/pull_request_template.md) requests test links, expected failure and verification commands. |
| `warnings_strict` | Must | Evidence | [Strict compiler configuration](../tsconfig.base.json) checks unused code, unchecked indexing, optional fields, overrides, fallthrough and declarations. Review exceptions locally. |
| `implement_secure_design` | Must | Evidence | [Assurance case](assurance-case.md) maps least privilege, separation of decisions, explicit denial and recovery safeguards to executable examples. |
| `crypto_weaknesses` | Must | Evidence | [Verification inventory](verification-keys.md) and [JWT tests](../packages/auth/test/jwt.test.ts) describe default algorithms and parameter checks. Review issuer and application overrides independently. |
| `crypto_algorithm_agility` | Should | Partial | [Verification policy](verification-keys.md) permits multiple supported token algorithms. Durable digest formats still require explicit migration planning. |
| `crypto_credential_agility` | Must | Evidence | [Credential providers](../packages/helpers/src/credentials.ts) can read separate secret files at use time and supply versioned material without compilation. [Tests](../packages/helpers/test/helpers.test.ts) cover version binding and disposal. |
| `crypto_used_network` | Should | Verify | Audit default protocols across adapters and drivers including local-development exceptions. [MySQL options](../extensions/storage-mysql/src/index.ts) permit operator-selected TLS. |
| `crypto_tls12` | Should | Verify | Check the minimum supported TLS versions across host runtimes and provider transports. The JS runtime alone cannot establish adapter-wide behavior. |
| `crypto_certificate_verification` | Must | Verify | MySQL explicitly verifies when TLS is selected. Demonstrate default rejection of untrusted certificates across supported transports and subrequests. |
| `crypto_verification_private` | Must | Verify | Verify with isolated local fixtures that credential-bearing requests cannot reach an unverified peer, including redirects and SDK transports. |
| `signed_releases` | Must | Gap | [Publication](../RELEASING.md) verifies registry signatures and npm attestations. Establish verifiable signatures and user verification instructions for source and separately distributed artifacts, with signing authority isolated from distribution. |
| `version_tags_signed` | Suggested | Gap | Local git tag -v v1.5.0 found no signature. Define a verified signing process for future important tags. Leave existing tags immutable. |
| `input_validation` | Must | Partial | [Core validation](../packages/core/test/core.test.ts) and [server admission](../packages/server/test/authorization.test.ts) cover selected boundaries. Inventory all restricted inputs, including imported state and provider responses, before a universal claim. |
| `hardening` | Should | Evidence | [Key enforcement](verification-keys.md), [sandbox tests](../packages/sandbox/test/sandbox.test.ts), scoped permissions and [credential history checks](credential-history.md) add defense in depth. Backend guarantees vary. |
| `assurance_case` | Must | PR | [Security assurance case](assurance-case.md) documents threats, attack surfaces, trusted components, countermeasures, denial tests and residual risks. Revisit these claims for each release. |
| `static_analysis_common_vulnerabilities` | Must | Evidence | [CodeQL on dev](https://github.com/mayurajs/mayura/actions/runs/51924726121) completed JavaScript/TypeScript and Actions analyses. Completion alone says nothing about unresolved alerts. |
| `dynamic_analysis_unsafe` | Must | N/A | No Mayura-authored memory-unsafe native implementation identified. Native runtimes and optional drivers remain third-party dependencies. |

## Coverage

On 26 December 2026 the full local Windows run used Node 24.14.1, pnpm 10.17.1 and Vitest V8 5.1.2
with CI=true, with no external service credentials supplied. It passed 5,840 tests and skipped 2,216
across 497 files (426 passed, 71 skipped). The measurement covered all 607 tracked source files in the
profile, including 454 package and 153 extension files. No runtime source change was required.

| Metric | Covered | Total | Vitest result |
| --- | ---: | ---: | ---: |
| Statements | 47,518 | 64,272 | 73.93% |
| Branches | 39,993 | 56,038 | 71.36% |
| Functions | 8,288 | 11,152 | 74.31% |
| Lines | 31,151 | 39,084 | 79.70% |

The strict statement check fails. At this denominator 51,418 statements must be covered, a gap of 3,900.
The largest uncovered counts were packages/storage-sql (1,991), packages/workflows (1,448) and
packages/storage-contracts (1,443). Prioritize missing behavior and instrumented integration tests
in these areas. Some tests exercise emitted JS outside the measured source paths. Investigate mapping
and skipped prerequisites before interpreting every uncovered statement as untested behavior.

To repeat the measurement in a clean checkout with Node 24.14.1 and pnpm 10.17.1, leave optional service
credentials unset and run the following commands.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm test:coverage
node scripts/check-coverage.mjs --silver
```

The coverage script builds and runs both configured Vitest projects with V8 instrumentation. It includes
untouched JS and TS files under package and extension source roots. The [validator](../scripts/check-coverage.mjs)
reconciles the per-file statement counts in `coverage/coverage-summary.json` against tracked files. A missing
module, inconsistent total or empty result invalidates the measurement. The strict command requires at
least four covered statements per five, before rounding. Run it only after a successful fresh measurement.
The [manual workflow](../.github/workflows/coverage.yml) runs both steps on dev or main once available on
the default branch. It adds no push, pull request or scheduled run. A failed suite cannot yield a passing
workflow even when Vitest writes a diagnostic report.

Declaration files add no executable statements. The denominator excludes generated build output, CLI copy-in assets and starter projects outside
source roots, examples, repository tooling and the website. Tests running in child processes or external runtimes
may execute code outside the V8 counters. Separate coverage of generated applications and other shipped code
needs a reviewed scope and deduplication before any project-wide claim.

## Regression evidence

For the six months ending 26 December 2026, scan non-merge commits reachable from the baseline for conventional
fix subjects, including scopes and breaking changes. Of 53 candidates, 44 also modified a test or spec file.
The 27 examples below link specific added tests to their original changes. The unit here is a commit.
A release or squash can contain multiple bugs, an infrastructure change can have no product bug, and fixes
can have other subjects. Do not use either count as the percentage of bugs covered.

Before answering the 50% requirement, the release owner should reconcile the dated issue tracker, private
intake, release notes and all fixes, deduplicate by actual bug and identify which received a new regression
test. Keep sensitive details private. Retain a dated aggregate and refresh the six-month window.

| Commit | Test at that revision | Behavior checked |
| --- | --- | --- |
| [6fc76306](https://github.com/mayurajs/mayura/commit/6fc7630665d9dbe67c5745ee812c276f356c7aa2) | [site/scripts/content.test.mjs](https://github.com/mayurajs/mayura/blob/6fc7630665d9dbe67c5745ee812c276f356c7aa2/site/scripts/content.test.mjs) | search keeps visible text and decodes entities once |
| [2afe14e0](https://github.com/mayurajs/mayura/commit/2afe14e0addf17b4a5918b47daa0eaef38dce092) | [packages/auth/test/jwt.test.ts](https://github.com/mayurajs/mayura/blob/2afe14e0addf17b4a5918b47daa0eaef38dce092/packages/auth/test/jwt.test.ts) | checks actual WebCrypto parameters for every verification key source |
| [4920af08](https://github.com/mayurajs/mayura/commit/4920af081c31208c2b6ab9fc7322248da071b35d) | [scripts/production-audit.test.mjs](https://github.com/mayurajs/mayura/blob/4920af081c31208c2b6ab9fc7322248da071b35d/scripts/production-audit.test.mjs) | the real optional SDK closures are release blocking and match the documented overrides |
| [b3b8d73f](https://github.com/mayurajs/mayura/commit/b3b8d73fc776698754ea4b1cabc745226ed624aa) | [scripts/ci-qualification.test.mjs](https://github.com/mayurajs/mayura/blob/b3b8d73fc776698754ea4b1cabc745226ed624aa/scripts/ci-qualification.test.mjs) | full qualification requires every framework lane and any triggered website checks |
| [346b9287](https://github.com/mayurajs/mayura/commit/346b9287dd5bb3d4f7c078692ee11cf24b490e5a) | [packages/cli/starters/support-agent/test/dev-request.test.ts](https://github.com/mayurajs/mayura/blob/346b9287dd5bb3d4f7c078692ee11cf24b490e5a/packages/cli/starters/support-agent/test/dev-request.test.ts) | keeps the upstream connection on the configured server and preserves the API path and query |
| [afeb6db0](https://github.com/mayurajs/mayura/commit/afeb6db06e082929dd5d4da27a6c1e0f74868e6f) | [scripts/production-audit.test.mjs](https://github.com/mayurajs/mayura/blob/afeb6db06e082929dd5d4da27a6c1e0f74868e6f/scripts/production-audit.test.mjs) | includes embedded browser dependencies and resolved optional peers in separate profiles |
| [29ab915f](https://github.com/mayurajs/mayura/commit/29ab915ff5ec6584026947fac9e1416c52f0cd52) | [packages/cli/starters/approval-workflow/test/refunds.test.ts](https://github.com/mayurajs/mayura/blob/29ab915ff5ec6584026947fac9e1416c52f0cd52/packages/cli/starters/approval-workflow/test/refunds.test.ts) | configures production once the values it asks for are filled in |
| [405cbbe7](https://github.com/mayurajs/mayura/commit/405cbbe778e81e7f9acb6cda592a3d309bd0b96d) | [extensions/sandbox-modal/test/provider.test.ts](https://github.com/mayurajs/mayura/blob/405cbbe778e81e7f9acb6cda592a3d309bd0b96d/extensions/sandbox-modal/test/provider.test.ts) | lets a command stop reading its input early, but never drops input while it runs |
| [a43d9f91](https://github.com/mayurajs/mayura/commit/a43d9f91ed75cc0c05760c95441332af2f06dbf8) | [extensions/sandbox-e2b/test/provider.test.ts](https://github.com/mayurajs/mayura/blob/a43d9f91ed75cc0c05760c95441332af2f06dbf8/extensions/sandbox-e2b/test/provider.test.ts) | lets a command stop reading early: the rest of its input is dropped once it has ended, never while it runs |
| [9232e740](https://github.com/mayurajs/mayura/commit/9232e7406c97d07317fd0c4c6ea750f94dc64d8b) | [packages/exporter-otlp/test/exporter.test.ts](https://github.com/mayurajs/mayura/blob/9232e7406c97d07317fd0c4c6ea750f94dc64d8b/packages/exporter-otlp/test/exporter.test.ts) | takes an empty {} answer labelled as text as success, and nothing else without the JSON type |
| [fe1e63ba](https://github.com/mayurajs/mayura/commit/fe1e63bab86b92d911900f0f3374e785cbfc71d3) | [extensions/provider-groq/test/provider.test.ts](https://github.com/mayurajs/mayura/blob/fe1e63bab86b92d911900f0f3374e785cbfc71d3/extensions/provider-groq/test/provider.test.ts) | with tools, asks for the answer in the strict format in one more call once the model calls no more tools, charging both |
| [6370c658](https://github.com/mayurajs/mayura/commit/6370c658193f35aa595eb454684906990d13e623) | [packages/workflows/test/abandoned-steps.sqlite.test.ts](https://github.com/mayurajs/mayura/blob/6370c658193f35aa595eb454684906990d13e623/packages/workflows/test/abandoned-steps.sqlite.test.ts) | settles a step abandoned by another process as unknown after its deadline, and never runs it again |
| [ec3577ce](https://github.com/mayurajs/mayura/commit/ec3577ce6975749bf9a5d67744ef4becd6f2b958) | [packages/provider-anthropic/test/thinking.test.ts](https://github.com/mayurajs/mayura/blob/ec3577ce6975749bf9a5d67744ef4becd6f2b958/packages/provider-anthropic/test/thinking.test.ts) | keeps a tool-call turn's signed thinking and sends it back unchanged, never as output |
| [f0bf2a43](https://github.com/mayurajs/mayura/commit/f0bf2a432cb16b5c68e983cbcafef916bb9c7dfe) | [packages/cli/starters/cli-agent/test/assistant.test.ts](https://github.com/mayurajs/mayura/blob/f0bf2a432cb16b5c68e983cbcafef916bb9c7dfe/packages/cli/starters/cli-agent/test/assistant.test.ts) | resolve a workspace named through a link or a short name as the folder it is (found by CI) |
| [cc681b70](https://github.com/mayurajs/mayura/commit/cc681b708c02bd22d67c898cd93bfd28faef8e10) | [packages/provider-openai/test/compatible-dialects.test.ts](https://github.com/mayurajs/mayura/blob/cc681b708c02bd22d67c898cd93bfd28faef8e10/packages/provider-openai/test/compatible-dialects.test.ts) | send the output limit as max_completion_tokens for models that refuse max_tokens (found by the live check) |
| [31a96eb3](https://github.com/mayurajs/mayura/commit/31a96eb34e38b44ef4a3ad539dc777dc57cca9a8) | [packages/storage/test/contracts.test.ts](https://github.com/mayurajs/mayura/blob/31a96eb34e38b44ef4a3ad539dc777dc57cca9a8/packages/storage/test/contracts.test.ts) | is a MayuraError: one catch, a general code, and the exact storage condition |
| [1f01eea5](https://github.com/mayurajs/mayura/commit/1f01eea528f010a908f3818aa9ef9073d1c72719) | [packages/cli/test/operations-errors.test.ts](https://github.com/mayurajs/mayura/blob/1f01eea528f010a908f3818aa9ef9073d1c72719/packages/cli/test/operations-errors.test.ts) | reports the server code, status and message next to the stable class |
| [f54c026f](https://github.com/mayurajs/mayura/commit/f54c026face19eb2427e55f9d76e599cc8ae67bb) | [packages/cli/test/dev.test.ts](https://github.com/mayurajs/mayura/blob/f54c026face19eb2427e55f9d76e599cc8ae67bb/packages/cli/test/dev.test.ts) | runs a template project's dist/index.js when there is no dev entry or application |
| [07bd2497](https://github.com/mayurajs/mayura/commit/07bd24973631d44e8b1639f10d0e87f1c3bce244) | [packages/tools/test/refusal.test.ts](https://github.com/mayurajs/mayura/blob/07bd24973631d44e8b1639f10d0e87f1c3bce244/packages/tools/test/refusal.test.ts) | treat a read that throws as a plain failure: nothing to reconcile, and its declared cost is charged |
| [2ad8c78b](https://github.com/mayurajs/mayura/commit/2ad8c78b197a301fafb691c76194c02b0fac3479) | [packages/cli/test/cli.test.ts](https://github.com/mayurajs/mayura/blob/2ad8c78b197a301fafb691c76194c02b0fac3479/packages/cli/test/cli.test.ts) | shows the approval digest of a tool step that waits for approval, and never the tool call |
| [d7681a77](https://github.com/mayurajs/mayura/commit/d7681a7746657907282a4d5c8e685791cef702e6) | [packages/cli/starters/support-agent/test/support.test.ts](https://github.com/mayurajs/mayura/blob/d7681a7746657907282a4d5c8e685791cef702e6/packages/cli/starters/support-agent/test/support.test.ts) | accept every tool schema and the output schema (strict JSON Schema) before anything is sent |
| [fe52f205](https://github.com/mayurajs/mayura/commit/fe52f2053f6f329f001cc5755032d43237210feb) | [packages/workflows/test/lifecycle-runtime.sqlite.test.ts](https://github.com/mayurajs/mayura/blob/fe52f2053f6f329f001cc5755032d43237210feb/packages/workflows/test/lifecycle-runtime.sqlite.test.ts) | charges a durable run the usage a tool reports, not its declared ceiling |
| [f1a9a517](https://github.com/mayurajs/mayura/commit/f1a9a51707a1597f1b76edf7de2911635ffc5ba4) | [packages/server/test/server.test.ts](https://github.com/mayurajs/mayura/blob/f1a9a51707a1597f1b76edf7de2911635ffc5ba4/packages/server/test/server.test.ts) | keeps a finished run whose outcome nobody has read, and answers 429 rather than drop it |
| [a5b4d723](https://github.com/mayurajs/mayura/commit/a5b4d723f87d09c82d305a9402308ebfc698a4e2) | [packages/client/test/workflows.test.ts](https://github.com/mayurajs/mayura/blob/a5b4d723f87d09c82d305a9402308ebfc698a4e2/packages/client/test/workflows.test.ts) | carries the approval of a waiting tool step and refuses one anywhere else |
| [ab77b497](https://github.com/mayurajs/mayura/commit/ab77b497ea22417be43202ab34fc5743e4d1ccde) | [packages/cli/test/cli.test.ts](https://github.com/mayurajs/mayura/blob/ab77b497ea22417be43202ab34fc5743e4d1ccde/packages/cli/test/cli.test.ts) | writes through links above the target to the real directory, but refuses a target that is itself a link |
| [5a48505b](https://github.com/mayurajs/mayura/commit/5a48505b37247bbe73ad93626c97474bffa830e9) | [packages/workflows/test/children-process-recovery.test.ts](https://github.com/mayurajs/mayura/blob/5a48505b37247bbe73ad93626c97474bffa830e9/packages/workflows/test/children-process-recovery.test.ts) | preserves a root success receipt after a guard-stage crash without replay |
| [b56f1659](https://github.com/mayurajs/mayura/commit/b56f1659f96468206afa4133f09c40651aa0e887) | [packages/storage-sqlite/test/workflow-tree-root-database.test.ts](https://github.com/mayurajs/mayura/blob/b56f1659f96468206afa4133f09c40651aa0e887/packages/storage-sqlite/test/workflow-tree-root-database.test.ts) | cancels approved prepared work that expires before first dispatch |
