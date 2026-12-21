# Home, locations and IP controls

Use these gestures with authorized Computer Use. Keep each action separate from the observation that verifies it. No screen coordinates are stable across skins or display scaling.

## Find the right endpoint

Open **Locations** with the chevron. The picker can remember a tab, expanded group and scroll offset. Identify the active heading. The compass opens **All Locations**, heart **Favourites**, map pin **Static IPs**, terminal-shaped icon **Custom Configs**, and magnifier **Search**. Clear a stale filter with its small ×. The outer chevron collapses the list.

| Goal | Selection |
| --- | --- |
| Best or nearest | In All Locations scroll to the top and find **Best Location**. This uses Windscribe's recommendation. It can be outside a specific requested country. |
| Region or country | Match the country and group heading. The US can have **US East**, **US Central** and **US West**. Prefer a usable row with good displayed latency in the requested area. Do not request physical location or GPS. |
| City or exact server | Search for one city or nickname, then cross-check the parent, city and nickname. For example, searching Harvard can distinguish **Boston – Harvard** from **Boston – MIT**. Read actual results every time. |
| Fastest within a region | Compare the live latency values of eligible rows. Lower measured latency is useful, but throughput is untested. Load bars, bandwidth labels and latency are different. Do not change list sorting unless asked. |
| Last, previous or “back” | For last used, use the matching current selection while OFF or MCP last mode. To return to a particular earlier connection, use its recorded city/nickname or static assignment. Last mode after a switch may mean the new server. Clarify if the former target is unknown. |
| Static | Use **Static IPs** and the assigned address or exact city. Match the IP if several rows share a city. Skip the purchase/add link. A pinned regular IP does not confer a static assignment. |

- Selecting a **+** expands a group and **−** collapses it. Wait for the rows to move and inspect again. Search filters as you type. **Return can connect**. For a read-only list, never activate a result. Scroll to collect requested matches, accounting for duplicates and unavailable rows. A search count can span multiple groups.
- Check premium/disabled markers and feature-specific restrictions such as crossed-out P2P before highlighting. Skip upgrade links. Never infer country from a truncated name, flag background, custom configuration name or previously selected row alone.
- Select the exact **city text** once for an approved connection. Compare the settled Home label, ON, protocol, port and firewall. A changed IP alone cannot prove a destination. If a requested country cannot be tied to the observed location, report that gap.
- When MCP returns a location list, prefer an exact unique nickname to target a specific server. A region, country code or city can choose among several data centers. If the requested name collides, use the unambiguous picker row. Never send a compound display label to a tool expecting one filter.

## Different hearts perform different actions

**Save or remove a location** in All Locations or Favourites. Highlight the exact ordinary city without activating it. With search focused, use Down/Up one step at a time. The first highlight may be the group. The city's hollow/filled heart appears beside the latency indicator only when highlighted. Click just that heart if the current state differs, then verify the Favourites list. A row-body click would connect. Static and custom rows have no such control. Removing a favourite can also affect a pinned IP. Check for that first.

**Favourite or unfavourite an IP** on the current eligible, connected regular server via the vertical dots next to the IP → heart. Read its state before toggling. A new pin can replace the previous pin for that location. Check Favourites for the expected pinned address versus **Random IP**. Unpinning can remove the location from Favourites. To remove a different IP use `unfavorite_ip` with its exact address when available. Never connect to an unrelated location to reveal a control.

**Rotate IP** via the same dots → circular arrow. Compare the old and new VPN addresses privately on a stable connection. Wait for rotation to finish and verify the address differs on the same server. An unavailable button, an unchanged value or an error leaves rotation unverified. Do not pin, reconnect or change servers as a substitute.

**Read IP or session details** only when requested. Prefer `get_public_ip` or read the settled address on Home, identifying Windscribe as the source. Avoid copying to the clipboard unless asked. An address may be stale during transitions. A protocol/status tooltip, where accessible, can show session duration and transfer. Account allowance is a separate measure.

## Change protocol for a connection

The protocol/port chevron opens **Change Protocol** for the current selection. The active row can have a check. Read offered rows and port dropdowns. On an inactive row the port value can open a menu when multiple ports exist. Selecting a port there stages it. Activating the protocol row starts a connection or reconnects to the last selection. Dismiss with Esc after inspection. **Cancel** on a failed-connection countdown can stop the attempt.

For a destination **and** protocol request, prefer a single MCP connect with both. Without MCP, check what the app is set to use. If it cannot apply both together, explain any necessary intermediate connection or persistent setting change before proceeding. Never route through a different place or protocol in violation of a constraint. **Set as Preferred** changes future behavior for this network. It needs that intent.

## Custom configurations and tray

- Use **Custom Configs** for an existing OpenVPN or WireGuard profile. **Choose** or the folder control points to a directory containing trusted `.ovpn` or `.conf` files. Selecting a directory can replace the displayed set. Confirm the specified folder and exact row, respect security warnings, and leave credentials, private keys and password storage to the user. Never read file contents into chat or download configs.
- A profile error, missing files or an unsafe directory requires correction before connection. **Clear** can disconnect an active custom tunnel and clear the app's directory selection. It is not a request to delete files. Do not replace a custom tunnel with a regular connection by assumption. On Welcome, **External Config Mode** is the separate account-free entry point.
- The tray/menu bar may expose **Show app**, **Preferences**, **Locations**, **Favourites**, **Static IPs**, **Custom configs**, **Connect/Disconnect**, firewall, **Help** and **Quit Windscribe**. Use the visible menu text. Location items there can connect immediately. Prefer Home when the status or the actual target is unclear.
