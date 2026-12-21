# Troubleshooting and diagnostic output

Investigate with the current tools and app before asking the user for information. Start with the symptom, the narrowest observation that can explain it, and the last known safe state. Do not collect raw logs, screenshots for sharing, environment dumps, account identifiers or credentials.

## Identify where the problem is

| Observation | Next action |
| --- | --- |
| Skill is available but a tool is missing, including in ChatGPT Work | Use the native Windscribe window through authorized Computer Use. A Mac helper's command limit does not constrain desktop controls. Never tell the user to enable MCP just because a tool name is absent. |
| App window has no readable controls in the accessibility tree | Inspect its own screenshot. Check the title, badge, button position, current tab and any modal. Try Show app from the tray if hidden. Reacquire after a skin, scale or display change. Do not use guessed clicks. |
| No local access to this device | Explain whether the host lacks desktop control, app permission or a local session. For a denied request stop. For an absent method offer the shortest available path in the intended app. Do not install, grant permissions or switch computers. |
| `CLI_NOT_FOUND` or server startup failure | Separate an absent server/runtime from an absent Windscribe client. Inspect host-provided startup errors. For MCP setup, refer to the packaged README. An operator can configure `WINDSCRIBE_CLI` as an absolute path. Never edit host settings during a VPN request. |
| `APP_ACCESS`, socket refusal or CLI timeout | A sandbox can block communication even with the client running. Windows needs the signed-in desktop session. A Mac shell can hide process information and cause the CLI to start another GUI. Do not relaunch, kill processes, change permissions, elevate or run InstallHelper. |
| `CLI_BUSY` or a competing operation | Allow the existing operation to finish and recheck. A crashed server lock can take two minutes to expire. Never delete it to force access. |
| `UNRECOGNIZED_OUTPUT`, unfamiliar CLI version or language | Leave unknown fields unknown. For a failed read check the authorized window. Never parse arbitrary text as a successful change. If asked for diagnostics identify version, failed operation and sanitized code. |
| Login, account, feature or entitlement error | Check the visible account/availability only as needed. Let the user authenticate in the app. Do not recommend an upgrade, invent a server, or turn a static request into a regular connection. |

## Resolve common app symptoms

- **Still OFF, wrong country or poor performance.** Verify the actual Home badge and exact location, any disabled rows, the selected list (regular, static or custom), current network override, connection mode and advertised ports. Use a live latency comparison before selecting a better server. For a request to fix a connection, use the least disruptive approved change. Respect all explicit constraints. A manual-mode failure may offer Switch to Auto, a persistent change.
- **Connecting, cycling, interference or a dropped chat.** Watch the app's own countdown. Allow an attempt to finish, checking for a failed protocol, a confirmation dialog or a warning. Never race it with another click. If status is pending or the previous server still appears, the new destination is unverified. On timeout, cancellation or lost response inspect state without reissuing or rolling back a change. Report the exact observed state and issue.
- **No internet after disconnect.** Check the separate firewall switch, Always On policy and app-reported internet. A blocking firewall may be working as configured. `FIREWALL_POLICY` prohibits disabling via the switch. Do not relax it, log out or quit as a repair.
- **VPN ON but a site or app behaves differently.** Check the target region, split mode and matching app/hostname rules, Connected DNS and R.O.B.E.R.T. scope. Account-wide filtering, a custom resolver and application-specific routing affect different things. Do not claim streaming access, a leak test or a measured speedup from the badge alone.
- **DNS or LAN failure.** Check for a local resolver warning, a port 53 conflict, fallback to Auto or a DNS leak warning. For printers or sharing check Allow LAN Traffic and gateway/hotspot state. Changing firewall exceptions or exposing a proxy is a distinct effect.
- **Split Tunneling stopped.** Check the enabled state again. Look for a Mac extension or Windows driver warning. Report any OS requirement without changing security controls. Verify the list and mode before claiming success after a restart.
- **WireGuard key limit.** Deleting an old key can break another device. Do not accept deletion as an incidental reconnect step. A one-off GUI prompt differs from the Linux headless policy. For a missing adapter, blocked IKEv2, an invalid custom profile or a service error, report the specific cause. Never disable OS protection or ignore a certificate warning.
- **Update, sign-in or sync failed.** Read the error category, check service availability if relevant, and preserve existing state. Never ignore an installer signature warning, upload logs, or send a support message on the user's behalf.

## Return actionable diagnostics

For normal success, report only the requested outcome. For failures give the operation and method, the failing stage, exact available non-sensitive error code, what was submitted and last observed VPN/firewall state. State any unknowns. Include a concrete next step when blocked. Never require the user to repeat a diagnostic you can already observe.

On **Mac standalone status failure**, include the helper's exact sanitized `error` and `diagnostics` objects in a JSON code block and its exit code, including nonzero exits. If the helper could not run, report the step and redacted host error. For GUI failures use the visible error text with personal details removed. Do not invent an errno, validation result or JSON fields. Never attach raw logs or a window image.
