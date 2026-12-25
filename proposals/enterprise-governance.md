# ADR · Mayura Enterprise Governance Toolkit

Proposed for maintainer review against clean dev b05e90efbd679a6e72769b7a18b1eee86edca755.
This matches the brief. No prior governance entry point. Additive minor API and new independently
versioned format, no change to existing storage, runtime, grants or retry behavior.

## Decision

Ship a private workspace module as mayura/governance in the existing package. Keep projection,
validation, deterministic review formatting and SHA-256 verification portable on supported
JS hosts. Node alone handles local files. Do not pull adapters into the SDK. The host authenticates,
binds one principal/project and grants governance:capture, governance:read and governance:export
independently. Export requires read too. Configure only authorized scoped source handles and immutable
instance IDs. Keep authz:audit admission and deadlines. Do not recursively authorize sink writes
through the observed authorizer. No observer or collector is an execution gate.

Use dedicated per-stream aggregate keys and append evidence and cursor in a single CAS on SQLite or
Postgres. Reopen on conflict, bound retries, leave failure visible. Store only validated projections.
The ordered lifecycle log is the source of workflow facts. Relay stages may redeliver, command journals
deduplicate, and telemetry can drop. None is a complete execution record. Approval, policy,
dispatch, receipt, disclosure and reconciliation are separate statements. Unavailable history,
uncertain timestamps and delivery losses are limitations even when the files verify.

## Threats and custody

Assume malicious payloads, identifiers, stale records, cross-tenant callers, interrupted collection
and modified exports. Trust in-process host code, identity verification, dedicated storage, clock,
scoped keyed reference issuer, authorized manifest and private local parent directory. No defense
against privileged writers, hostile JS proxies or a forged replacement manifest. Deny absent grants,
validate plain data before projection, use opaque identifiers, bound every batch, reject incompatible
wire versions, and never export operational records. Treat pseudonyms as sensitive. Separate keys,
backups and access controls per retention partition. Rotate by opening a new partition and retain
historical keys under custody. Apply legal holds before retiring a partition. Restore from tested
backups and resume registered sources without replaying effects. A missing partition cannot be
reconstructed from counters. Record that loss. No aggregate delete or operational purge.

Version 1 uses canonical UTF-8 JSON and NDJSON plus a generated Markdown summary. The manifest
binds the declared population and byte digests. Keep a separately authenticated manifest off-host.
There is no distributed snapshot or signature guarantee. Reject unknown versions until explicitly
migrated. Alternatives rejected include a new database, a global tenant scan, raw run dumps,
a collector on every dispatch and treating success in tests as compliance.

[ISO overview](https://www.iso.org/standard/42001). Selected Annex A associations are candidate
review questions pending authorized review. The organization determines applicability, assessments,
controls, reviewers and retention. No certification, conformance, capture or audit guarantee.
