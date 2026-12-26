# Security policy and reporting

## Supported versions

The latest stable 1.x release (currently the 1.5.x line) receives security fixes. Upgrade to the latest
patch. We do not backport fixes to older 1.x releases. After a new major ships, the previous major receives
security fixes for 12 months. Previews receive best-effort support. See [Support](SUPPORT.md) and
[Versioning](docs/project/versioning.md#support-window). Optional packages have independent versions.
Report suspected issues even if you cannot reproduce them on the latest release.

## Report privately

Use [GitHub's private vulnerability-reporting facility](https://github.com/mayurajs/mayura/security/advisories/new).
If GitHub is unavailable, email dev@rokad.co with "Mayura security" in the subject. Start with a short
description and arrange a private exchange before sharing sensitive details. Never file a public issue or
PR for an undisclosed vulnerability. Do not send live credentials, customer records or unredacted logs.

Include the package and exact version, runtime, relevant adapters, expected boundary, observed impact
and a minimal reproduction with synthetic data if available. Test only systems you control.

## Response and disclosure

The project owner aims to acknowledge reports within 48 hours. This is a response target, not a contractual
SLA or a deadline for a fix. If you have no acknowledgement after 48 hours, follow up by email with the
report reference. Maintainers check for unanswered reports, prioritize critical issues immediately and
record receipt, first response, severity, affected versions, disposition and remediation dates privately.

Limit disclosure to people needed for remediation. Coordinate a fix, advisory and credit with the reporter.
Publish after a fix is available or on a mutually agreed disclosure date. Record the rationale for closing
any report as inapplicable. Credible unresolved reports block release. Reference assigned public advisory
identifiers in release notes when shipping fixes.

## Security boundaries

The [security model](docs/project/security.md) describes what Mayura protects. Mayura has not had an independent security audit.
The [assurance case](security/assurance-case.md) connects the trust boundaries to automated tests and operator duties.

In-process tools, schemas, guards and model adapters are trusted application code. Permission declarations
cannot prevent a malicious callback from importing host APIs. Cancellation is cooperative. Code Mode runs
model-generated programs in a sandbox. Review the selected sandbox's limits and the isolation requirements
for multi-tenant workloads in the security model.

## Release review

A release owner must verify that private reporting is enabled before publishing any release.

Each release requires a reviewed threat model, dependency and secret scanning, provenance/contents verification, supported-version policy, abuse/fault evaluation, sandbox qualification, migration/restore tests and access-control review appropriate to its claims. Existing automated tests are evidence for their cases, not proof against all attacks.
