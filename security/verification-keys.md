# Verification keys and random material

Review scope • Mayura-authored runtime and starter sources at dev `6c275cdd` plus the JWT checks in this change.
This is evidence for the [OpenSSF Passing security criteria](https://www.bestpractices.dev/en/criteria/0?details=true).
Repeat the inventory when an adapter, host contract or default changes.

| Boundary | Default and enforced policy | Responsibility outside Mayura |
| --- | --- | --- |
| [JWT verification](../packages/auth/src/keys.ts) and [issuer checks](../packages/auth/src/jwt.ts) | Explicit algorithm list. RSA PKCS#1 v1.5 signature verification and PSS require at least 2048 bits, per [JWA](https://www.rfc-editor.org/rfc/rfc7518#section-3.3). P-256/384/521 for ES256/384/512 and Ed25519 for EdDSA. HS256/384/512 require at least 256 bits and a matching hash. Check the WebCrypto key again at verification, including [Clerk PEM](../extensions/auth-clerk/src/index.ts) and custom sources. | Choose trustworthy issuers and supply high-entropy HMAC material at least as long as the selected hash. Use asymmetric verification when possible. |
| [AG-UI interrupts](../packages/ag-ui/src/interrupts.ts), [server](../packages/server/src/authorization.ts), [thread](../packages/threads/src/authorization.ts) and [memory](../packages/memory/src/authorization.ts) cursors | AES-256-GCM with fresh 96-bit IVs from WebCrypto and scope-bound additional data. Process keys use 32 random bytes where generated. | Generate separate 32-byte secrets for interrupts and any shared server cursor key, store securely and coordinate rotation. |
| [API keys](../packages/keys/src/manager.ts), [frontend claims](../packages/storage-contracts/src/frontend-tools.ts), [viewer](../extensions/browser-viewer/src/viewer.ts), inspector and sandbox identifiers | WebCrypto random bytes. API key material defaults to 32 bytes with a 16-byte minimum. Browser viewer tokens use 32 bytes and CSP nonces use 16 bytes. | Use a runtime with genuine WebCrypto. A byte count alone cannot establish entropy. |
| [Webhooks](../packages/workstream/src/webhooks.ts), [SigV4](../packages/files/src/sigv4.ts), [Azure Blob](../extensions/filestorage-azure-blob/src/index.ts) | HMAC-SHA-256. Webhook secret resolution enforces a 16-byte floor. Cloud credentials come from the application or issuer. | Use provider-issued credentials and high-entropy webhook secrets. Provider key generation and TLS policies require separate review. |
| [Digests](../packages/core/src/bytes.ts) and CLI starters | SHA-256 using native hashing where available, including a portable synchronous implementation for edge runtimes. Node starters use the platform crypto APIs for random secrets and HMAC. | A digest does not authenticate an issuer. Do not use these helpers for password storage. |

## Repeatable review

Run from the repository root. Check runtime sources, including extensions, before extending these conclusions.

```sh
git grep -nE 'getRandomValues|randomUUID|Math\.random\(|subtle\.|node:crypto' -- 'packages/*/src/*.ts' 'extensions/*/src/*.ts' ':!*generated*'
pnpm vitest run packages/auth/test packages/keys/test packages/ag-ui/test extensions/auth-clerk/test packages/workstream/test
```

- `crypto_random` — platform randomness for project-generated keys and nonces. The reviewed uses of
  `Math.random` were retry jitter and test namespace suffixes.
- `crypto_keylength` and `crypto_working` — the above defaults and checks cover the reviewed mechanisms.
  No legacy interoperability exception identified. Confirm externally supplied key policies and
  third-party defaults separately before making broader claims.
- `crypto_password_storage` — authentication delegates end-user passwords to issuers. Review again if
  Mayura adds a password store. API keys are generated credentials.
- `crypto_call` — the portable hashing fallback is project code. Retain this distinction in the assessment.
