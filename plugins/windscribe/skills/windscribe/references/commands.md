# Windscribe MCP and bundled commands

Use only the tools the selected installation exposes for the target device. A local server can be named after a test installation. Host prefixes can vary. Discover capabilities without running shell probes. All inputs are JSON objects. Each example shows a single call. Never send CLI flags, arbitrary commands or credentials.

## Operations

| Tool | Input and decision |
| --- | --- |
| `get_status` | `{}` for login, connectivity, connection, validation, firewall, active location/protocol/port and a reported update. A missing update is inconclusive. |
| `get_public_ip` | `{}` for “what is my IP?” Report the address and public/VPN label as given. No external IP service or leak-test claim. |
| `get_account_usage` | `{}` for allowance. Preserve the returned used/total strings and units. |
| `get_cli_info` | `{}` for CLI version, platform and advertised commands. A listed CLI command need not be an MCP tool. |
| `list_ports` | `{"protocol":"wireguard"}`. Use only returned ports. This lists VPN transport ports, separate from port forwarding. |
| `show_locations` | `{"kind":"all"}`, `{"kind":"favorites"}` or `{"kind":"static"}`. `uiRequired: true` means inspect Windscribe's picker if available. An empty result in this case does not establish an empty list. |
| `connect` | `{"location":"best"}`, `{"location":"US"}`, `{"location":"Harvard","protocol":"wireguard","port":443}`, `{"mode":"static","location":"Dallas"}` or `{"mode":"last"}`. Follow the rules below. |
| `disconnect` | `{}`. Check the new firewall state. If the app changed it, report the change without toggling it back. |
| `set_firewall` | `{"enabled":true}` or `{"enabled":false}`. Use only for a requested switch change. Respect Always On. |
| `rotate_ip` | `{}`. Requires an eligible validated connection. Check for a verified change on the same server. |
| `favorite_ip` | `{}`. Pin the current VPN IP on an eligible connected location. Use the app for a city-only favourite. |
| `unfavorite_ip` | `{"ip":"192.0.2.42"}` with the actual requested IPv4/IPv6 address. Removing a pin can remove the favourite. |
| `logout` | `{}` preserves the observed firewall by default. `{"firewall":"on"}` or `{"firewall":"off"}` only if explicitly requested. Disconnects and requires sign-in to resume. |
| `update_app` | `{}` for an explicit installation request. May start an installer or restart Windscribe. Recheck the app version when possible. |
| `list_amneziawg_presets` | `{}` if the installed CLI advertises the feature. Listing does not set a preset. |
| `set_key_limit_behavior` | Linux headless only. `{"behavior":"keep"}` or `{"behavior":"delete"}`. Delete permits removing the oldest WireGuard key at the limit and can affect another device. |
| `reload_preferences` | Linux headless only. `{}` to reload the existing configuration when explicitly requested. This can change DNS, firewall and routing. Do not edit files. |

**Connect selection.** Default mode is `regular`. Pass one catalog filter (country code, region, city or nickname). Multiple matches can yield different servers. For an exact city/nickname pair, check the catalog and use a unique nickname. For `static` pass a matching assigned city/IP exactly. For `last` omit `location`. Omit protocol and port unless requested. Allowed protocols are `wireguard`, `ikev2` (Mac/Windows), `udp`, `tcp`, `stealth` and `wstunnel`. An integer port needs a protocol. The server checks it against the current list. Do not invent or substitute a port.

**Check results.** Read `isError`, `ok`, `verified`, `status`, `warnings`, `message` and `error`. Mutations include preflight checks and, where supported, bounded verification. Do not overlap commands or duplicate polling. A verified connection requires connected state, passed validation and a match for any requested protocol/port. Compare the observed destination separately with the goal. A requested alias alone is insufficient. `verified: false` with `ok: true` means the command completed without verified read-back. Report acceptance separately from confirmation. Failure after submission may leave changes in effect.

## Standalone terminal fallback

Use only when the Windscribe tools and appropriate desktop control are absent, or for explicit helper diagnostics. The host must permit local commands on the intended computer. Do not substitute this for a failed or denied call. The portable build lacks the executable.

Resolve `../../server/dist/windscribe-mcp` from the directory containing the installed SKILL.md (append `.exe` on Windows). Use only that installation's absolute executable. If missing, inaccessible, wrong-platform or blocked, report the exact step and stop. Do not search for another executable, install, elevate or alter permissions.

Tell the user you're using the installed helper. Send three distinct arguments, using a structured argument list or safe shell quoting. The third argument is one JSON object string. Never interpolate user text into a command. Read one JSON result from stdout even when the exit code is nonzero. Apply the same authorization, scope and verification as MCP.

- **macOS** supports only `["--call","get_status","{}"]`. It reads the running app's socket without launching anything. On failure include the exact sanitized `error` and `diagnostics` objects it returned in a JSON code block **and the exit code**, even on a nonzero exit. If launch failed, report the failing step and host error with private paths redacted. `ECONNREFUSED` can reflect sandbox restrictions even with a running app. Do not retry via CLI.
- **Windows/Linux** support the listed operations subject to CLI capabilities. Example arguments for a requested disconnect are `["--call","disconnect","{}"]`. Use the same checks before and after a change. A CLI read can start the app. Avoid sensitive values in command history.
- An unknown OS, malformed response, timeout or interruption is never evidence that a change succeeded. Report the last observed state. Never resubmit a change automatically.
