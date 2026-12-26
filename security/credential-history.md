# Reviewing the credential scan

`node scripts/secret-scan.mjs` checks tracked and non-ignored untracked files. The normal CI gate uses this
mode. For the full history, fetch the remote branches and tags into a clean full clone, then run

```sh
git fetch origin --prune --tags
node --test scripts/secret-scan.test.mjs
node scripts/secret-scan.mjs --history
```

The weekly default-branch job checks objects reachable from HEAD, local origin tracking refs and tags.
It has read-only repository access, installs no dependencies and does not run on website pushes.
A successful local scan covers what was fetched. It cannot establish that all forks, hidden refs,
deleted branches, archives or provider alerts are clean.

- Exit 0 means no unreviewed pattern matches in the scanned content.
- Exit 1 means findings. CI prints counts. Local triage includes at most 50 locations. Keep locations private.
- Exit 2 means incomplete, including a shallow history, missing content, unsupported working files,
  objects over 8 MiB or Git errors. Investigate before recording a pass.

The scanner checks known ASCII formats, including embedded strings in binary files.
It does not unpack archives, inspect tree names, detect every encoding or validate credentials against services.
The only private key fixture exemption binds to exact localhost test bytes.
Three historical URL matches are bound to complete object digests and finding kind.
Two contain the same documentation placeholder and one is a synthetic telemetry example.

For a possible exposure use [private reporting](../SECURITY.md), immediately revoke or rotate the credential,
review access and check GitHub secret-scanning alerts. Never paste a value into a PR or test it against a provider.
Record the affected period and remediation privately. A later deletion does not revoke a credential.
