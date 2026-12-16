# Public package discovery audit

On 16 December 2026, [all 262 package versions in the snapshot](./coverage-2026-12-16.json)
passed `absolute-manifest coverage` from `@absolutejs/manifest@0.10.1`.
The agent catalog included each package by name. Five packages declare
contract 1 and 257 declare contract 2.

The inventory covers public, named `@absolutejs/*` packages in the checkouts
reviewed for this rollout. It includes workspace members, tracked standalone
packages outside workspace lists and the generated BVM launcher. Private roots
and generated platform-specific binary payloads are excluded. This is a dated
sample of exact versions, including prereleases. Dist-tags can move.

Each integrity value is the SHA-512 digest verified against the npm archive.
The audit checked the exported module's presence and validated the serialized
manifest, package identity and contract. It did not run tools from the catalog.
The provider field records a declared Doctor contract. Compute and Queue
declare dedicated providers. Other packages still expose discovery metadata.

## Recheck a version

Use an empty directory and the exact version from the snapshot. For example,
with Bun, npm, jq, OpenSSL and tar installed, run the following from the
repository root in Bash.

```bash
set -euo pipefail
snapshot="$PWD/docs/coverage-2026-12-16.json"
name=@absolutejs/compute
row=$(jq -ce --arg n "$name" '.packages[] | select(.name == $n)' "$snapshot")
version=$(jq -r .version <<<"$row")
expected=$(jq -r .integrity <<<"$row")
cd "$(mktemp -d)"
archive=$(npm pack --silent --ignore-scripts "$name@$version")
actual="sha512-$(openssl dgst -sha512 -binary "$archive" | openssl base64 -A)"
test "$actual" = "$expected"
tar xzf "$archive"
bunx --package @absolutejs/manifest@0.10.1 absolute-manifest coverage package
bunx --package @absolutejs/manifest@0.10.1 absolute-manifest coverage --agents package
```

For a project audit, pass all installed package directories to one invocation.
Include standalone subdirectories when maintaining a monorepo. Workspace
globs can omit packages that the publishing workflow still ships.
