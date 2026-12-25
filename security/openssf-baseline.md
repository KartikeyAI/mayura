# Mayura OpenSSF baseline

Assessed December 26, 2026 (IST) at [dev 6c275cdd](https://github.com/mayurajs/mayura/tree/6c275cddcd1e01f8c5a1b2c245b892ad1c576ac3).
The tree matched [main 79f3fddf](https://github.com/mayurajs/mayura/tree/79f3fddfc639e106c8d194b6d2c4de98611035c1).
Paths refer to that snapshot. This records the state before follow-up PRs. Live services and branch rules can change.

## Best Practices Passing

[OpenSSF criteria](https://www.bestpractices.dev/en/criteria/0) reviewed individually.
**46 evidence-backed, 14 unknown, 6 proposed N/A and 1 gap** across 67 criteria.
Of 43 mandatory items, 30 have evidence, 10 need verification and 3 have proposed N/A rationales.
Evidence identifies an observed practice. Unknown requires another check. N/A requires maintainer confirmation.
These are engineering triage labels. Only the badge program determines the displayed status.

### Project and documentation

| Criterion | Requirement | Assessment | Evidence or follow-up |
| --- | --- | --- | --- |
| `description_good` | Must | Evidence | [Homepage](https://mayurajs.com/) and README explain typed tools, approvals and durable agents. |
| `interact` | Must | Evidence | README links installation, contribution instructions and SUPPORT.md with issue routes. |
| `contribution` | Must | Evidence | CONTRIBUTING.md describes topic branches, PRs into dev and a separate main promotion. |
| `contribution_requirements` | Should | Evidence | CONTRIBUTING.md covers tests, API review, documentation and commit style. |
| `floss_license` | Must | Evidence | Apache-2.0 in LICENSE, package.json and contribution terms. |
| `floss_license_osi` | Suggested | Evidence | [Apache-2.0](https://opensource.org/license/apache-2-0) is OSI approved. |
| `license_location` | Must | Evidence | [Root license](../LICENSE) and NOTICE accompany the package. |
| `documentation_basics` | Must | Evidence | [Documentation index](../docs/README.md) links installation, quickstart and examples. |
| `documentation_interface` | Must | Evidence | Typed declarations, [API report](../compatibility/api-report.json) and input/output examples in docs. |
| `sites_https` | Must | Evidence | HTTPS project site, GitHub source and npm registry metadata retrieved. |
| `discussion` | Must | Evidence | [Issues](https://github.com/mayurajs/mayura/issues) and pull request threads provide searchable public discussions. |
| `english` | Should | Evidence | English documentation and contribution and support channels. |
| `maintained` | Must | Evidence | Recent releases and [toolkit PR](https://github.com/mayurajs/mayura/pull/65) through December 2026. |

### Change control

| Criterion | Requirement | Assessment | Evidence or follow-up |
| --- | --- | --- | --- |
| `repo_public` | Must | Evidence | [Public Git repository](https://github.com/mayurajs/mayura) readable without a login. |
| `repo_track` | Must | Evidence | Git commit history includes parent, author, time and patch. |
| `repo_interim` | Must | Evidence | PRs #65, #66, #68 and #69 preserve changes before v1.5.0. |
| `repo_distributed` | Suggested | Evidence | Distributed Git history and tags are available. |
| `version_unique` | Must | Evidence | Eleven GitHub releases with distinct versioned tags, including two candidates. |
| `version_semver` | Suggested | Evidence | [Versioning](../docs/project/versioning.md) defines SemVer and independent adapter releases. |
| `version_tags` | Suggested | Evidence | All eleven listed releases have corresponding Git tags. |
| `release_notes` | Must | Evidence | All eleven release bodies are populated. See the [v1.5.0 upgrade notes](https://github.com/mayurajs/mayura/releases/tag/v1.5.0). |
| `release_notes_vulns` | Must | N/A | No published project advisories or identified assigned project runtime fixes in the reviewed release notes. Recheck private history before filing. Dependency advisories are separate. |

### Reporting

| Criterion | Requirement | Assessment | Evidence or follow-up |
| --- | --- | --- | --- |
| `report_process` | Must | Evidence | [Support](../SUPPORT.md) links the issue tracker and bug reporting guidance. |
| `report_tracker` | Should | Evidence | GitHub Issues is the designated tracker. |
| `report_responses` | Must | N/A | No non-PR issues in the public archive. Confirm no other intake channels for the assessment window. |
| `enhancement_responses` | Should | N/A | No public enhancement issues in the same sample. Confirm any external requests separately. |
| `report_archive` | Must | Evidence | Public issues and PR discussion history are searchable. |
| `vulnerability_report_process` | Must | Evidence | [Security guide](../docs/project/security.md#reporting-a-vulnerability) explains private intake. |
| `vulnerability_report_private` | Must | Evidence | GitHub reports enabled on the transferred repository. SECURITY.md includes a fallback email. |
| `vulnerability_report_response` | Must | Unknown | Review six months of private intake and initial acknowledgements against 14 days. Use N/A only if there were no reports. |

### Build, test and quality

| Criterion | Requirement | Assessment | Evidence or follow-up |
| --- | --- | --- | --- |
| `build` | Must | Evidence | Root build runs TypeScript project compilation and the UI style build in CI. |
| `build_common_tools` | Suggested | Evidence | Node.js, pnpm and TypeScript versions and commands in CONTRIBUTING.md. |
| `build_floss_tools` | Should | Evidence | Framework builds with FLOSS tools on Linux. No hosted credentials required to compile. |
| `test` | Must | Evidence | Vitest tests and node:test scripts are in the Apache-2.0 tree with public commands. |
| `test_invocation` | Should | Evidence | Root pnpm test and pnpm check scripts. |
| `test_most` | Suggested | Unknown | No aggregate measurement demonstrating most branch, input and feature coverage. Record a coverage report. |
| `test_continuous_integration` | Suggested | Evidence | [Qualification workflow](../.github/workflows/ci.yml) runs on PRs and integrated commits. |
| `test_policy` | Must | Evidence | CONTRIBUTING.md requires regression cases including permission denials and recovery. |
| `tests_are_added` | Must | Evidence | PR #65 added four governance test files including CLI and PostgreSQL cases. |
| `tests_documented_added` | Suggested | Evidence | Contributor change checklist item 3 states the policy. |
| `warnings` | Must | Evidence | [Strict TypeScript](../tsconfig.base.json) includes unused code and unchecked index checks. |
| `warnings_fixed` | Must | Evidence | Type errors block the shared checks job. The released commit passed. |
| `warnings_strict` | Suggested | Evidence | Strict mode, exact optional properties, override and fallthrough checks, library checks enabled. |

### Security

| Criterion | Requirement | Assessment | Evidence or follow-up |
| --- | --- | --- | --- |
| `know_secure_design` | Must | Unknown | A threat model cannot attest to an individual's knowledge. Request a primary developer's confirmation against the detailed criteria. |
| `know_common_errors` | Must | Unknown | Obtain a primary developer's confirmation of familiarity with common implementation errors and mitigations. |
| `crypto_published` | Must | Evidence | Documented defaults use published algorithms. See packages/auth/src/keys.ts and packages/core/src/bytes.ts. |
| `crypto_call` | Should | Gap | Core implements a synchronous JavaScript SHA-256 fallback on edge runtimes. Document the rationale and assess a maintained portable implementation before changing durable digests. |
| `crypto_floss` | Must | Evidence | Node crypto, Web Crypto in open runtimes and the Apache-licensed portable implementation are available. |
| `crypto_keylength` | Must | Unknown | JWT shared secrets have a 32-byte minimum. Complete the key-size inventory across issuer-supplied keys and adapters before asserting coverage. |
| `crypto_working` | Must | Unknown | Record an owner-reviewed inventory of default algorithms, modes and any protocol exceptions across supported profiles. |
| `crypto_weaknesses` | Should | Unknown | Include external adapter defaults in the same review before claiming coverage. |
| `crypto_pfs` | Should | N/A | The framework delegates transport key agreement to the deployment TLS stack. Reassess if Mayura implements a key exchange. |
| `crypto_password_storage` | Must | N/A | Reviewed auth interfaces delegate user authentication to issuers. They do not maintain an end-user password database. |
| `crypto_random` | Must | Unknown | AG-UI uses crypto.getRandomValues for nonces and IVs. Confirm all key and nonce sources including optional providers. |
| `delivery_mitm` | Must | Evidence | HTTPS delivery via npm and GitHub with published provenance for the three changed packages. |
| `delivery_unsigned` | Must | Evidence | Release tooling uses TLS registry endpoints and verifies artifact integrity. No HTTP checksum source identified in the delivery path. |
| `vulnerabilities_fixed_60_days` | Must | Unknown | Reconcile advisory age, applicability and fixes across the repository and optional profiles. The qualified install audit alone cannot close this. |
| `vulnerabilities_critical_fixed` | Should | Unknown | Check critical report and remediation timestamps privately. Prioritize the withheld profiles below. |
| `no_leaked_credentials` | Must | Unknown | Tracked-tree scan passed for 2,727 files with one allowance. Confirm secret scanning alerts and history, including the former namespace. |

### Analysis

| Criterion | Requirement | Assessment | Evidence or follow-up |
| --- | --- | --- | --- |
| `static_analysis` | Must | Evidence | [CodeQL results](https://github.com/mayurajs/mayura/actions/runs/51847639709) include JavaScript/TypeScript and Actions on the released commit. Retain equivalent evidence for each major release. |
| `static_analysis_common_vulnerabilities` | Suggested | Evidence | CodeQL security queries cover JavaScript/TypeScript and Actions. |
| `static_analysis_fixed` | Must | Unknown | Review confirmed alert severity, disposition and remediation times. A successful scan alone is insufficient. |
| `static_analysis_often` | Suggested | Unknown | Verify default setup coverage across dev and main and the scan schedule. A release run cannot establish frequency. |
| `dynamic_analysis` | Suggested | Evidence | Vitest runs randomized fast-check properties in core, context and storage contracts as part of qualification. |
| `dynamic_analysis_unsafe` | Suggested | N/A | No project-authored memory-unsafe implementation identified in the framework source. Native third-party drivers require separate review. |
| `dynamic_analysis_enable_assertions` | Suggested | Evidence | Core budget and byte property tests run assertions in CI. |
| `dynamic_analysis_fixed` | Must | Unknown | Reconcile confirmed dynamic findings with fixed versions and dates. Verify applicability if none were found. |

## Scorecard

The [v5.7.0 check catalog](https://github.com/ossf/scorecard/blob/v5.7.0/docs/checks.md)
documents 20 checks including SBOM and Webhooks. The Linux CLI returned 11 results, including one inconclusive result.
**Local score 7.5/10** on that subset. No hosted result was available from the
[public API](https://api.scorecard.dev/projects/github.com/mayurajs/mayura) at assessment time.
Remote means the local scan did not return this check. No remote scores are inferred.

| Check | Local | Evidence and limitations |
| --- | --- | --- |
| Binary-Artifacts | 10 | No binary artifacts detected in the source snapshot. |
| Branch-Protection | Remote | [main](https://api.github.com/repos/mayurajs/mayura/rules/branches/main) and [dev](https://api.github.com/repos/mayurajs/mayura/rules/branches/dev) require PRs and Qualification gate. Both prohibit deletion and force pushes. Zero required approvals, no stale dismissal or code-owner requirement. Main requires linear history. |
| CI-Tests | Remote | [Main qualification](https://github.com/mayurajs/mayura/actions/runs/51847640045) passed. Check recent PR coverage with the hosted evaluator. |
| CII-Best-Practices | Remote | No badge entry found using the current and previous GitHub repository URLs. Complete the assessment with maintainers. |
| Code-Review | Remote | Toolkit PR #65 had zero recorded GitHub reviews and the same author and merger. No independent approval requirement. Sample is not a repository-wide rate. |
| Contributors | Remote | Two public contributor accounts. Independent organizational affiliations are unverified. |
| Dangerous-Workflow | 10 | No flagged patterns in the local workflow scan. |
| Dependency-Update-Tool | 10 | Weekly npm and Actions entries. The separate site lockfile lacks an explicit update entry. |
| Fuzzing | 10 | Detected TypeScript property-based tests. No claim of continuous hosted fuzzing. |
| License | 9 | Root Apache-2.0 text present. Local classification did not identify OSI or FSF status. |
| Maintained | Remote | Recent version tags, merged PRs and 325 dev commits in the preceding 90 days. |
| Packaging | Unscored | Local detector returned -1. [Protected release](https://github.com/mayurajs/mayura/actions/runs/51856800333) publishes through npm OIDC using a reviewed release plan. |
| Pinned-Dependencies | 4 | 34 of 34 action references and 9 of 15 container references pinned. Six starter base images and 15 npm commands flagged. Exact versions alone do not pin bytes. |
| SAST | 0 | Local mode has no PR history. Hosted CodeQL ran on the release commit. Verify actual PR coverage remotely before changing setup. |
| SBOM | Remote | CycloneDX sbom.cdx.json attached to v1.5.0. Check contents against the package plan and remote detection separately. |
| Security-Policy | 10 | SECURITY.md exists. [Private reporting](https://api.github.com/repos/mayurajs/mayura/private-vulnerability-reporting) enabled. Opening still refers to 1.0 and the policy sets no acknowledgement target. |
| Signed-Releases | Remote | npm reports SLSA provenance v1 on all three updated packages. Verify release asset signatures separately. No standalone signature observed among latest release assets. |
| Token-Permissions | 10 | Scoped workflow permissions detected. Verify repository default and review checkout credential persistence in the publishing job. |
| Vulnerabilities | 0 | 165 distinct OSV advisory IDs in the repository scan. Scope and reachability require separate triage. |
| Webhooks | Remote | Hook configuration requires administrator evidence. Verify authenticated delivery without collecting or exposing secrets. |

## Scope of the advisory findings

The [production audit](../scripts/production-audit.mjs) covered 107 packages, five optional peer profiles,
embedded inspector assets and 752 distinct dependency versions. No blocking findings or approved exceptions
were reported for qualified profiles. Two [excluded peer profiles](../compatibility/production-audit.json)
need remediation before qualification.

| Optional peers | Critical | High | Moderate | Low |
| --- | ---: | ---: | ---: | ---: |
| @mayurajs/browser-stagehand | 1 | 13 | 15 | 6 |
| @mayurajs/sandbox-codesandbox | 1 | 8 | 12 | 1 |

Counts are per profile and may overlap. The repository-wide OSV results and the production dependency audit
use different inventories, data sources and identifiers. Do not subtract their totals or infer the number
of exploitable framework defects. Triage affected versions and deployment exposure privately, starting with
critical findings. Record affected profiles, publication dates, remediation deadlines and retest results.
Keep these profiles unqualified pending compatible fixes.

## Reproduction and evidence handling

Use a clean checkout and [Scorecard v5.7.0](https://github.com/ossf/scorecard/releases/tag/v5.7.0)
on Linux. The assessed linux_amd64 archive had SHA-256
`3b08ec0a8681806c3e744ec9210742a502c7d66f06f25523b70f7128738235d3`.
Scorecard queries live advisory services. Keep detailed findings outside the public repository.

```sh
set -eu
revision=6c275cddcd1e01f8c5a1b2c245b892ad1c576ac3
test "$(git rev-parse HEAD)" = "$revision"
git diff --exit-code 79f3fddfc639e106c8d194b6d2c4de98611035c1 "$revision" --
umask 077
work=$(mktemp -d)
mkdir "$work/source"
git archive "$revision" > "$work/source.tar"
tar -xf "$work/source.tar" -C "$work/source"
scorecard --local="$work/source" --format=json --show-details > "$work/scorecard.json"
pnpm install --frozen-lockfile --ignore-scripts
node scripts/secret-scan.mjs
pnpm audit:production > "$work/production.log" 2>&1
```

Public evidence included all 70 entries returned by the GitHub issues endpoint (all PRs), the published
advisories endpoint (empty), releases, contributors, PR #65 reviews, branch rules, CodeQL checks and npm
metadata for the v1.5.0 plan. Recheck time-sensitive evidence before filing. Have maintainers review private
records in place, record only redacted counts and dates, and confirm reviewer independence. Do not post
private reports, credentials or raw alerts. No badge, SLSA level or independent audit is claimed.
