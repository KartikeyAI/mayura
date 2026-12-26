# Mayura security assurance case

This argument covers Mayura's first-party runtime, HTTP admission, tools, workflows and evidence handling.
It assumes operators select a backend capable of the guarantees they need. It does not establish the
security of every application, extension or deployment. See the [security contract](../docs/project/security.md)
and [reporting policy](../SECURITY.md).

## System and trust boundaries

1. A client sends a request to the host application. An authentication callback or identity integration
   supplies the verified principal. The host binds resources to a tenant, project and principal. The client,
   request body and model cannot choose their own authority.
2. The [runtime](../docs/concepts/runtime.md) accepts a scoped run with explicit
   [permissions](../docs/concepts/permissions.md), limits and optional authorization policy. A provider
   receives only what the application sends. Treat its response, retrieved text and tool arguments as
   untrusted even when their transport is authenticated.
3. The tool registry maps names to application code. Execution can require a decision about an exact
   proposal. Workflow workers use storage contracts to coordinate claims and receipts across restarts.
   An external service can accept a write before a worker sees its acknowledgement.
4. The server controls disclosure of results. The [governance toolkit](../docs/guides/enterprise-governance.md)
   can project evidence separately. Its readers need their own access checks. An exported package crosses
   another boundary when it leaves the operator's storage.

Trusted components include host callbacks, adapters, installed code, worker identities, the selected
store, time source, deployment configuration and signing or verification material. A malicious in-process
extension can use the host's privileges directly. An attacker may control a client, a document, model
output or an upstream response. A worker may crash, a review may expire, or authorization may change
while work is running.

## Claims and counterexamples to test

Each row gives a reason for a bounded claim, one way to challenge it and a remaining dependency.

| Requirement and threat | Control and executable evidence | Residual responsibility |
| --- | --- | --- |
| Reject an identity with an unacceptable verification key. | [JWT policy tests](../packages/auth/test/jwt.test.ts) check actual key parameters across key sources. [Server tests](../packages/server/test/authorization.test.ts) exercise server-owned policy and scoped denials. | Configure issuer, audience, trusted keys and host identity mapping correctly. Never take scope directly from a request body. |
| Prevent a prompt or forged tool call from granting access. | Explicit grants limit reachable operations. [Tool authorization](../packages/tools/test/authorization.test.ts) and [workflow admission](../packages/workflows/test/authorization.test.ts) exercise denial before side effects. [Approval tests](../packages/tools/test/approval.test.ts) check that ambiguous review predicates require review. | Grant the minimum capabilities, validate inputs and enforce resource ownership inside each trusted integration. A model can still propose harmful values inside a valid schema. |
| Prevent stale consent or a lost acknowledgement from causing a second write. | [Reconciliation tests](../packages/server/test/approval-reconciliation.test.ts) reject changed reviews and live leases and recover interrupted recording from the same receipt. [Ingestion tests](../packages/rag/test/rag.test.ts) keep uncertain stages invisible. | Bind approval to exact input. Require independent proof when the outcome is unknown. External effects still require provider idempotency or operator reconciliation. |
| Limit disclosure following revocation. | [Runtime tests](../packages/runtime/test/authorization.test.ts) check denial of both final and streamed results when policy changes. The decision to start work cannot authorize every future read. | Configure revocation-aware policy. Previously sent bytes cannot be recalled. Apply separate access, retention and redaction controls to traces and backups. |
| Contain resource abuse and generated programs. | [Budget tests](../packages/core/test/budget-accounts.test.ts) exercise accounting. [Sandbox tests](../packages/sandbox/test/sandbox.test.ts) exercise denied network access and unsupported configurations. | Set finite limits and qualify the actual backend for the tenant boundary. Cancellation is cooperative. In-process tools have host authority. |
| Detect forged or incomplete governance evidence. | [Projection tests](../packages/governance/test/governance.test.ts) check forged fields, actor isolation, ordering and interrupted writes. Verify the exported package against an independently trusted reference. | Preserve receipts, record missing evidence and protect verification material separately. A consistent export alone cannot prove upstream events were truthful or complete. |

## Review and reproduction

With the [development dependencies](../CONTRIBUTING.md) installed, run the following without service credentials.

```sh
pnpm build
pnpm vitest run packages/auth/test/jwt.test.ts packages/server/test/authorization.test.ts packages/tools/test/authorization.test.ts packages/workflows/test/authorization.test.ts packages/tools/test/approval.test.ts packages/server/test/approval-reconciliation.test.ts packages/rag/test/rag.test.ts packages/runtime/test/authorization.test.ts packages/core/test/budget-accounts.test.ts packages/sandbox/test/sandbox.test.ts packages/governance/test/governance.test.ts
```

During release review, record the commit, selected backends, test results, skips and any changes to these
assumptions. Revisit the affected row when changing a boundary. A failed assertion or an unsupported
backend leaves that claim unverified. Coordinate private remediation under the reporting policy.
