# Connection preferences

Open **Preferences → Connection** (plug). Confirm the title and scroll inside the panel. The top links open subpages. Lower cards contain additional controls. Recheck after expanding a section. Use **Back** for the parent page. Follow the app's actual labels if the platform, version or language differs.

Before editing, record only the relevant current values and the VPN/firewall baseline. Explain the actual routing impact at confirmation time. Some settings apply immediately, some need a reconnect, and some can activate saved rules as soon as enabled. Do not disconnect, restart, override another rule or grant OS permissions as an incidental step. Distinguish a saved preference from its observed effect.

## Startup and network rules

| Request | Control and checks |
| --- | --- |
| Start the app at login | **General → Launch on Startup**. **Start Minimized** changes window behavior. Neither establishes a VPN by itself. |
| Connect on launch or when joining a network | **Connection → Auto-Connect** uses the last location. Check the selected destination and any network-specific rules. Do not change the default location implicitly. |
| Secure new networks | **Network Options → Auto-Secure Networks** sets the default for newly encountered networks. It does not edit every saved network. |
| Secure or exclude one network | **Network Options → Current Network** or **Other Networks** → the exact entry → **Auto-Secure**. Home's network chevron is a shortcut to the current entry. Secured enables auto-connection, Unsecured can disconnect on joining. Verify the named entry without exposing other networks. |
| Prefer a protocol here | On the network's page, enable **Preferred Protocol**, then select the offered protocol and port. This overrides global Connection Mode. Turning the override off returns control to global settings. |
| Forget one network | **Forget Network** removes a stored Windscribe rule. It can be hidden for the current network. Do not substitute **Clear Wi-Fi History**. |

On Mac, if the client cannot identify individual networks due to Location Services permissions, changes may apply to **all Wi-Fi**. Stop a one-network edit if identity is ambiguous. Do not collect coordinates. **Clear Wi-Fi History** removes SSID/MAC information at the OS level. It is destructive and separate from forgetting one rule. Confirm its scope immediately before proceeding.

## Firewall, LAN and connection mode

- The Home **FIREWALL** switch controls the current kill switch. ON while disconnected may cut off the chat and all internet access. OFF may let traffic leave outside the VPN. Check the existing state, click only for the requested change, and verify the thumb or tool reading. Never turn it off as a troubleshooting shortcut.
- **Firewall Mode** controls future behavior. **Manual** gives direct control. **Auto** reveals **When?** with **Before Connection** or **After Connection**. **Always On** and **Always On+** can keep traffic blocked even when disconnected and disable Allow LAN Traffic. The + variant warns of losing Windscribe API access when disconnected. Do not change a persistent policy to force a temporary switch. Check mode and actual switch separately.
- **Allow LAN Traffic** is for printers and local services. Check Always On and sharing first. The client warns that LAN exceptions can expose DNS and local traffic when disconnected. Disabling LAN can break a gateway or hotspot. A conflict prompt can appear *after* a toggle has changed. Check both values before reporting or continuing.
- **Connection Mode → Auto** lets Windscribe choose. **Manual** reveals **Protocol** and **Port** when the port map is ready. Select from the current list, in that order, then recheck both. A network's Preferred Protocol may win. Use the Home protocol picker for a one-time connection. Do not save a preference to answer a list question.
- **Packet Size** has Auto and Manual MTU. Enter only the requested value and check whether the field reverted. **Auto-Detect & Generate MTU** requires connectivity and VPN disconnected. The UI notes no effect on TCP-based protocols. **IP Stack** concerns WireGuard egress (Auto or IPv4 Only where offered).
- **Anti-Censorship Settings** contains Protocol Tweaks, Server Routing, Large TLS and Custom SNI Domain. Only apply the requested control. **Protocol Tweaks → Enabled** can reveal **Amnezia Config** if presets are loaded. Server Routing can increase latency, Large TLS affects API requests and the SNI field applies to Stealth and WStunnel. Never invent domains or presets. Leave certificate validation on.

## Split tunneling

Use **Connection → Split Tunneling** for apps and destinations. In 2.25.8 the split rule set applies across networks. Network Options has no per-Wi-Fi split list. For a network-only request, preserve the global rules and explain the scope conflict directly. Split DNS controls name resolution separately.

1. Translate the intent before editing. **Exclusive** sends listed apps, IPs and hostnames outside the VPN. **Inclusive** sends only listed items through it, allowing other traffic outside. “Keep my banking app off VPN” is Exclusive. “Only my browser should use VPN” is Inclusive. Changing modes reverses the meaning of **every** existing entry.
2. Check enabled state, mode and both lists where visible. When off, toggling on reveals them and can immediately restore stored rules. For an inspection leave it off. For a change, account for that exposure before enabling. If existing rules conflict, pause before reversing, clearing or broadening them. Do not leave an unacknowledged partial configuration.
3. **Apps → Search/Add Apps** searches the app list. Choose the correct installed app, checking for similarly named helpers. Windows may show running programs. Use the manual add/file chooser only for the named application. **IPs & Hostnames** takes one plain IP, CIDR range or hostname per entry. Use the add control and confirm the new row. Avoid schemes, paths, credentials and invalid masks.
4. Remove only the requested row via its remove control. Handle duplicate, reserved range, missing driver/extension and size-limit messages directly. Never delete other rows to make space. When disabling the feature, preserve the list unless removal was requested.
5. Reopen the panel, verify enabled state, mode and both counts, and inspect the exact entries changed. Check Home for warnings. A missing Mac split-tunnel system extension or Windows driver can disable the feature again. Do not claim an application traffic test from a saved list.

## DNS and filtering

- **Connected DNS** affects the VPN session. **Advanced Options → App Internal DNS** is for the client's own lookups outside the tunnel. For blocking categories see **R.O.B.E.R.T.** Switching resolvers can affect filtering. Do not turn off account filters to diagnose DNS.
- Choose **Auto**, **Custom**, **Control D** or **Local DNS** only as requested and offered. Local DNS can depend on a running local service. For Custom, enter the exact approved IP, DoH or TLS endpoint in **Upstream 1**. For Control D, have the user enter their API key privately and select the intended device. Do not echo resolver credentials or URLs with secrets.
- For **Split DNS**, check the primary first. Enable the control only for a split, set **Upstream 2** and use **Domains** for the requested exceptions routed to the second resolver. Inspect existing entries, enter only accepted domains/patterns, and verify the resulting list and both upstream selections. An empty list cannot route exceptions. Preserve unrelated domains.
- Check for DNS leak warnings, port 53 conflicts, missing local DNS and resets to Auto. Read back values after leaving the page. Do not accept a different resolver automatically.

## Proxy, sharing and other controls

- **Proxy Settings** configures a LAN proxy for the client's TCP connection. Choose a supported type, address and valid port (1–65535). Keep any username/password entry in the app. This is separate from offering a proxy to other devices.
- **Proxy Gateway** shares a local HTTP or SOCKS endpoint. Confirm network exposure, authentication and whether it should run **Only when VPN is connected** before enabling. Hidden saved settings may take effect immediately. Check **Allow LAN Traffic** and any conflict prompt. Select **Proxy Type**, Auto or the requested **Port**, and **Require Authentication** as agreed. Never expose generated credentials. Verify the assigned endpoint is available without claiming another device connected.
- **Secure Hotspot** (Windows) needs a supported adapter and Wi-Fi. IKEv2 or Inclusive split tunneling can conflict. Check LAN permission, SSID and sharing status. Keep passwords private. **Terminate Sockets** (Windows) closes active TCP sockets when the tunnel comes up.
- **MAC Spoofing** is hidden on Mac. On supported Windows/Linux clients inspect **Interface**, **MAC Address** and **Auto-Rotate MAC**. Linux needs active NetworkManager. A manual rotation can require VPN disconnection and drop the current network. This changes a network adapter address, separate from rotating a VPN IP.
- **Decoy Traffic** is experimental and consumes data. Check **Fake Traffic Volume** (Low, Medium, High) and **Estimated Data Usage** per hour. Report the estimate, never guarantee an outcome.
