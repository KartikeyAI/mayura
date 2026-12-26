# OpenSSF Passing follow-up

Review date • 26 December 2026 (IST). Start with the [baseline in PR 71](https://github.com/mayurajs/mayura/pull/71)
at `dev` commit `6c275cdd`. This reviews its ten unresolved mandatory criteria and three provisional
applicability decisions against the [detailed Passing criteria](https://www.bestpractices.dev/en/criteria/0?details=true).
The other 30 mandatory rows retain their baseline evidence. This is a maintainer review aid.
A proposed change, a green build or a private recollection alone cannot establish a released fix.

## Evidence and decisions

| Criterion | Finding | Evidence or remaining decision |
| --- | --- | --- |
| `know_secure_design` | Attested | A primary developer confirmed knowledge of the ten design principles in the detailed criterion. Reconfirm if maintainership changes. |
| `know_common_errors` | Attested | A primary developer confirmed familiarity with relevant error classes and at least one mitigation per class. |
| `crypto_random` | Source evidence | [Inventory and checks](https://github.com/mayurajs/mayura/pull/76) cover generated secrets, IVs and nonces. Applications supply their own production keys. |
| `crypto_working` | Source evidence | The same inventory lists signature verification, authenticated encryption, signing and hashing mechanisms. No known broken default mode identified in that scope. Revisit vendor-specific protocols before expanding that conclusion. |
| `crypto_keylength` | Fix proposed | Verify the [common key checks](https://github.com/mayurajs/mayura/pull/76) on the release commit, including custom and offline key sources. Confirm provider key constraints for supported deployments. |
| `crypto_password_storage` | Proposed N/A | Mayura delegates end-user authentication to issuers. Generated API credentials are distinct from user passwords. |
| `release_notes_vulns` | Proposed N/A | No assigned public Mayura runtime vulnerability identified in the reviewed [release history](https://github.com/mayurajs/mayura/releases) and public [advisories](https://github.com/mayurajs/mayura/security/advisories). Check for external identifiers before filing. Include assigned runtime identifiers in the release that fixes them. |
| `report_responses` | Verify | The public archive had no non-PR bugs at baseline. Check all intake channels for the selected 2–12 month reporting window and record counts acknowledged. Require a majority where reports exist. Correct the preliminary N/A classification as this criterion has no explicit N/A option. |
| `vulnerability_report_response` | Verify | Check private channels, including the previous namespace, for the preceding six months. Confirm every initial reply took at most 14 days or justify N/A with zero reports. |
| `no_leaked_credentials` | Partial | [History review](https://github.com/mayurajs/mayura/pull/77) covered 8,689 blobs, 495 commits and 13 annotated tags. Historical pattern matches were reviewed examples. Check platform alerts and any other public material before signing off. |
| `vulnerabilities_fixed_60_days` | Verify before release | Use the dependency review below. Record the first public date and first fixed release for applicable medium-or-higher issues. Check public disclosure through the first patched release against 60 days. Escalate overdue items immediately. |
| `static_analysis_fixed` | Verify | Review [site changes](https://github.com/mayurajs/mayura/pull/78) and [test changes](https://github.com/mayurajs/mayura/pull/79). Confirm results in a new CodeQL scan on the integrated commit. Record confirmation and repair dates privately for applicable findings. |
| `dynamic_analysis_fixed` | Verify | Re-ran the fast-check suites in core, context, runtime and storage contracts. Reconcile prior failures with private triage records and dates for confirmed medium-or-higher exploitable findings. Passing current tests does not establish remediation history. |

## Dependency review

[PR 75](https://github.com/mayurajs/mayura/pull/75) restores both optional SDK profiles to the
release gate. The proposed dependency revision (`b2cc81c2`) passed the npm advisory check for all 107 publications, five optional
peer profiles and embedded inspector dependencies without exceptions. Both npm consumer installs with
the documented overrides returned zero findings. Chrome used an offline model and the Docker VM fixture
used a fake SDK. Provider behavior beyond that scope remains unverified.

The first SDK-only revision (`8e2164ff`) still had 136 distinct npm advisories across the **whole**
workspace lockfile, including starters, examples and development tools. Of the 122 rated moderate
or higher, 39 had [OSV](https://osv.dev/) publication timestamps before 26 October 2026 UTC.
This age screen used 00:00 UTC on 25 December 2026 as the reference point. OSV publication dates are only a triage signal.
These are matches for third-party packages. Assess affected configurations and the earliest public
disclosure separately before attributing a vulnerability to Mayura.

After refreshing the starter manifests and resolving the build tool dependencies, both the whole
workspace audit and the separate website audit returned zero known findings on their respective branches.
Seven workspace starter checks passed with `--skip-packed` (Next.js, React Router, TanStack Start,
SvelteKit, Nuxt, Hono and support-agent). Verify packed installations again in qualification.
pnpm overrides affect this workspace only. Regenerate and audit existing consumer installations and
starter lockfiles independently. Retest overrides crossing major versions when removing or updating them.
The dependency review does not establish a release date. Track the first release that ships these changes.

## Private closeout

Use a restricted record per report. Keep report contents, credentials, reproduction details and alert locations
out of this document. Store the intake channel, UTC receipt and first human acknowledgement, confirmation,
severity source, first public date, affected configurations, fix commit, first fixed release and verification date.
For static and dynamic findings track the confirmation-to-fix interval separately from the public disclosure clock.
A tool's severity label alone does not establish exploitability.

Before each release, the security maintainer reconciles public issues and advisories with private intake,
GitHub scanning, dependency audits, property-test failures and the prior release's open items. Record a dated
aggregate even if zero. For a confirmed vulnerability, document the affected versions, mitigation and upgrade
in the release notes once disclosure is coordinated. Review critical findings immediately. Never reset
the public clock on transfer, branch promotion or rediscovery.

Keep separate totals for published profiles, starter and development dependencies, and the website.
Reproduce on the exact candidate after merging the changes, with Node and pnpm from the repository.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm audit:production
pnpm audit
node --test scripts/production-audit.test.mjs scripts/secret-scan.test.mjs
node scripts/secret-scan.mjs
node scripts/secret-scan.mjs --history
pnpm --dir site audit
```

Require a full clone for history. The checks need the relevant PRs integrated. Record scan coverage and
incomplete results explicitly. Review unsupported components and installed overrides in the consuming app.
Do not submit a badge claim based solely on the pull requests.
