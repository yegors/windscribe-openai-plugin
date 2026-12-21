# Windscribe plugin

Windscribe 0.4.0 includes a TypeScript MCP server with 17 tools and a [desktop skill](plugins/windscribe/skills/windscribe/SKILL.md). The skill can operate the Windscribe window using approved Computer Use for features beyond MCP and in local sessions where the host only exposes the skill.

## Runtime

The MCP server requires Windscribe with its modern CLI and a local MCP-capable desktop host. The portable ZIP uses Node.js 22+ on PATH. The standalone ZIP embeds Bun and requires no separate runtime. Both bundle their dependencies and use stdio. The skill can also use the local Windscribe interface with appropriate host permissions.

The host must launch the server on the intended computer in the signed-in user's session. Windows sandbox restrictions may block communication with the running Windscribe app. The server does not elevate itself. Host tool permissions govern approval of network and firewall changes.

See [packaged runtime documentation](plugins/windscribe/README.md) for timeouts, locking, data handling, configuration, and platform limitations.

## ChatGPT desktop

ChatGPT Work can recognize Windscribe without exposing its MCP tools. When an operation lacks a tool, the skill uses [Computer Use](https://learn.chatgpt.com/docs/computer-use) on the native app, subject to the host's app access and confirmation rules. This includes connecting, switching, disconnecting, favourites, firewall controls, network preferences, split tunneling, DNS, R.O.B.E.R.T., appearance and troubleshooting. App windows may show IP addresses, account details and network names to the host.

In a fresh local thread, try `@Windscribe check my VPN status` followed by `Show me the available US East locations without connecting`. The skill should answer from the tools or picker, leaving settings unchanged. A subsequent connection request should resolve the endpoint and proceed through the host's approval flow. Verify the actual city and ON/OFF badge. For app-only tests see the [Work scenarios](docs/LIVE-TESTING.md#chatgpt-work-and-desktop-controls).

The macOS **terminal** fallback supports only `--call get_status '{}'` via the running app's socket. In a restricted session a socket denial can surface as `ECONNREFUSED` even when ownership checks pass. In the [2.25.8 Mac client](https://github.com/Windscribe/Desktop-App/blob/v2.25.8/src/client/client-common/utils/macutils.mm#L87), process visibility determines whether [the CLI launches another GUI](https://github.com/Windscribe/Desktop-App/blob/v2.25.8/src/windscribe-cli/main.cpp#L114). Keep the CLI path disabled in Mac shell fallback commands. The app's own controls avoid this startup path. Windows and Linux retain the standalone command fallback.

OpenAI limits [desktop-only plugins](https://developers.openai.com/plugins/deploy/desktop-only) to local threads and allows any language or runtime that speaks MCP over stdio. The host determines which tools are available. Public submission of a local MCP server requires an approved partner organization.

## Standalone desktop build with Bun

Use Python 3.9+ and Bun 1.4.4 on the target OS and architecture. The following example builds and tests the Apple Silicon package from the repository root. The smoke test contacts the installed Windscribe app and performs read-only checks.

```fish
cd server
bun install --frozen-lockfile --ignore-scripts
bun test
cd ..
python3 build.py --standalone
unzip dist/windscribe-0.4.0-bun-darwin-arm64.zip -d dist/bun-native
bun server/scripts/smoke.mjs dist/bun-native/server/dist/windscribe-mcp
```

The build runs strict TypeScript checks before compilation. The compiler reads `server/src/index.ts` directly. Both packaged MCP manifests launch the executable. The source checkout and portable submission draft keep their Node configuration. Keep bun.lock and package-lock.json in sync when changing dependencies. When updating Bun, refresh [the runtime license](https://github.com/oven-sh/bun/blob/bun-v1.4.4/LICENSE.md) and version check in build.py together.

The macOS build uses an ad hoc signature for local testing. Before public distribution, review Bun's JavaScriptCore redistribution and relinking requirements, sign with Developer ID, notarize, regenerate the archive and checksum, and verify a clean desktop install including executable permissions. Windows and Linux standalone builds need separate validation. Confirm native package acceptance and platform targeting with OpenAI during [local MCP allowlisting](https://developers.openai.com/plugins/deploy/desktop-only).

## Project layout

- `server/src/`: MCP registration, CLI execution, validation, status parsing and verification.
- `server/test/`: automated process, service and MCP protocol tests.
- `server/scripts/`: dependency bundling and read-only stdio smoke test.
- `server/package-lock.json`: pinned dependency graph.
- `plugins/windscribe/`: package source, including portable and Codex-compatible manifests/configuration, logo, and skill. Building adds the installable runtime.
- `docs/`: internal testing, submission review, demo and website disclosure documents.
- `.agents/plugins/marketplace.json`: existing `windscribe-dev` development catalog.
- `dist/windscribe-0.4.0.zip`: release ZIP, with SHA256 sidecar.

The release inventory explicitly includes five task guides, the project MIT license and dependency notices. The build verifies the skill's guide links against that inventory. Test fixtures, account data, development dependencies and package caches are excluded.

## Build and test

From this project directory, with Node.js 22.18+ (for TypeScript tests) and Python 3.9+ installed, use PowerShell:

```powershell
npm.cmd --prefix server ci --ignore-scripts --no-fund
npm.cmd --prefix server test
python build.py
```

On macOS, Linux, or WSL:

```sh
npm --prefix server ci --ignore-scripts --no-fund
npm --prefix server test
python3 build.py
```

The build uses the locked packages, regenerates the runtime from source, checks matching manifests and MCP configuration, and creates a ZIP with stable file metadata and a SHA256 checksum. JavaScript dependencies must be installed before building. The initial `npm ci` needs registry access; build and unit tests do not.

Generated bundles (`plugins/windscribe/server/dist/`), the packaged license copy (`plugins/windscribe/LICENSE`), release archives (`dist/`), and submission drafts (`submission/`) are ignored by Git. A fresh checkout must be built before local installation or smoke testing. Commit the source, root `LICENSE`, manifests, assets, development catalog, and `server/package-lock.json`; distribute the generated ZIP separately. Text files use LF line endings through `.gitattributes`.

For a live **read-only** MCP test, run this in the normal user session where Windscribe runs:

```powershell
npm.cmd --prefix server run smoke
```

This launches the actual bundle through an MCP SDK client, initializes it, discovers 17 tools, and calls `get_status`, `list_ports`, `get_cli_info`, `get_public_ip`, and `get_account_usage`. IP and usage values are omitted from the test log. To test an extracted release, pass its absolute `server/dist/server.cjs` path to `node server/scripts/smoke.mjs`.

## Local installation

After building, from this project directory:

```powershell
codex plugin marketplace add .
codex plugin add windscribe@windscribe-dev --json
```

Register the marketplace once per machine. The install command refreshes its cached plugin. Start a fresh local chat and select Windscribe. Verify version 0.4.0 and, in a local MCP session, the 17 tools. Editing this source directory alone does not refresh an installed copy.

The separately installed shared-workspace plugin has a different release lifecycle. Updating the local development plugin does not update that shared entry. Public-directory approval is also separate from this working local package.

See the [live-testing guide](docs/LIVE-TESTING.md) for prompts and expected results and [test results](docs/TEST-RESULTS.md) for verified behavior and remaining coverage.

## Submission preparation

- [Submission review and remaining requirements](docs/SUBMISSION-REVIEW.md)
- [Demo walkthrough](docs/DEMO-WALKTHROUGH.md)
- [Website disclosure draft](docs/WEBSITE-COPY-DRAFT.md)
- [Initial commit audit](docs/INITIAL-COMMIT-AUDIT.md)

Commands and package paths in these documents are relative to the repository root unless stated otherwise.

## License

This project is licensed under the [MIT License](LICENSE), copyright 2026 Windscribe. The build copies this license into every release package. Bundled dependencies retain their own licenses, included in `server/dist/THIRD-PARTY-NOTICES.txt` inside the package.

## References

- [OpenAI desktop-only plugins](https://developers.openai.com/plugins/deploy/desktop-only)
- [MCP TypeScript SDK server documentation](https://ts.sdk.modelcontextprotocol.io/server)
- [Windscribe's CLI reference](https://github.com/Windscribe/Desktop-App/blob/master/skills/windscribe-cli/SKILL.md)
