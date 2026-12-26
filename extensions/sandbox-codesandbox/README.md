# @mayurajs/sandbox-codesandbox

[CodeSandbox (Together) sandboxes](https://codesandbox.io/docs/sdk) for `mayura/sandbox`: Firecracker microVMs forked
from a template, through the CodeSandbox SDK (`@codesandbox/sdk`).

Use this audited npm profile on Node 24. Merge the overrides into your application's root `package.json`
before installation. Mayura's workspace overrides do not propagate to consumers. The Hono pin is for
`mayura@1.5.0` only. Remove that override when upgrading to a release with patched Hono.

```json
{
  "overrides": {
    "@codesandbox/sdk": {
      "@sentry/node": "10.78.2",
      "map-canvas": { "xml2js": "0.6.2" },
      "semver": "7.8.6",
      "js-yaml": "4.3.3",
      "lodash": "4.18.1",
      "cross-spawn": "7.1.2"
    },
    "mayura": { "hono": "4.13.28" }
  }
}
```

```bash
npm install --save-exact mayura@1.5.0 @mayurajs/sandbox-codesandbox @codesandbox/sdk@2.4.2
npm audit --omit=dev
```

Commit the resulting lockfile and use `npm ci` in deployment. Recheck after dependency changes.
The overrides cover the SDK library, including its optional telemetry tree. The bundled vendor CLI is outside
this review. Avoid invoking it.
Verify your provider in isolation before deployment. The dependency audit and offline SDK checks do
not certify live service behavior or other dependency resolutions.

```ts
import { createSandboxes } from 'mayura/sandbox';
import { codeSandboxSandboxes } from '@mayurajs/sandbox-codesandbox';

const sandboxes = createSandboxes(codeSandboxSandboxes({ apiKey }), {
  maxSandboxes: 5, maxLifetimeMs: 3_600_000,
  network: ['all'], // CodeSandbox VMs always reach the internet
});
const sandbox = await sandboxes.create({ lifetimeMs: 600_000, network: 'all' });
const result = await sandbox.exec(['node', '-e', 'console.log(6 * 7)']);
await sandbox.release();
```

- **CodeSandbox VMs reach the internet**, and this provider has no way to stop them, so it cannot enforce the network
  `'none'`: sandboxes are created only with `'all'`, listed in `createSandboxes` and asked for.
- Sandboxes are created **private** (CodeSandbox's own default is public), forked from `template` (its universal
  template by default; a sandbox's `image` names another), on `vmTier` (your workspace's default otherwise). `cpus` and
  `memoryMiB` are refused, and labels become tags (at most 10).
- CodeSandbox has no maximum lifetime: a release deletes the sandbox at its lifetime, and it hibernates when idle for
  that long (at most a day) should the release never come. A hibernated sandbox is kept, and can cost storage, until
  you delete it.
- CodeSandbox runs commands in a terminal, which joins and changes their output, so commands write their output to
  files, of which only as much as is kept is read back; standard input travels as a file. A timeout or cancellation
  kills the command's shell and every process carrying its tag. Files use the SDK's file system.
- `url(port)` gives a URL with a host token that lasts as long as the sandbox; anyone with it can open the port.
- **The SDK is a peer you install yourself** (`@codesandbox/sdk` 2.4.2 or a later 2.x): it brings its command line's
  dependencies with it, some of which declare no licence (such as `buffers`), so Mayura does not install it for you.
  It is loaded when first needed and typed here by its shape, since its own type files do not resolve under NodeNext.
  With `sdk` you pass a client you made instead. Node only. Options: `apiKey` (or `sdk`), `template`,
  `vmTier`, `workdir` (`/project/sandbox`), `maxLifetimeMs` (24 hours).

See the [sandbox guide](https://mayurajs.com/docs/guides/sandboxes/). Apache-2.0.
