import { z } from 'zod';
import { setTimeout as delay } from 'node:timers/promises';
import { CliError, SerialExecutor, WindscribeCli } from './cli.ts';
import { handleFeature } from './features.ts';

export const protocolSchema = z.enum(['wireguard', 'ikev2', 'udp', 'tcp', 'stealth', 'wstunnel']);
export const connectSchema = z.object({
  location: z.string().trim().min(1).max(120).regex(/^[\p{L}\p{N}][\p{L}\p{N} .,'():_-]*$/u, 'Use a location name, nickname, region, country code, or static IP.').default('best').describe('Requested VPN destination in the Windscribe server catalog, or an assigned static IP. Never ask for the user\'s physical location, home address, or GPS coordinates.'),
  mode: z.enum(['regular', 'static', 'last']).default('regular'),
  protocol: protocolSchema.optional(),
  port: z.number().int().min(1).max(65535).optional()
}).strict().refine(v => !v.port || v.protocol, { message: 'An explicit port requires a protocol.' })
  .refine(v => v.mode !== 'static' || v.location !== 'best', { message: 'Static mode requires a city or IP.' })
  .refine(v => v.mode !== 'last' || v.location === 'best', { message: 'Last-location mode cannot specify a location.' });
export const portsSchema = z.object({ protocol: protocolSchema }).strict();
export const firewallSchema = z.object({ enabled: z.boolean() }).strict();
export const locationsSchema = z.object({ kind: z.enum(['all', 'favorites', 'static']).default('all') }).strict();
export const emptySchema = z.object({}).strict();

export type Status = z.infer<typeof statusSchema>;
// One-shot diagnostics are not part of the MCP response schema.
export type ToolResult = z.infer<typeof resultSchema> & {
  diagnostics?: {
    transport: string; platform: string; arch: string; runtime: string;
    stage: string; reason: string; errno: number | null; syscall?: string | null;
    socketMode: string | null; ownerMatches: boolean | null;
    bytesReceived: number; elapsedMs: number;
  };
};

export function parseStatus(text: string): Status {
  // 2.25.8 prints aligned, shorter labels and uses suffixes for tunnel checks.
  // Read whole fields only. Never forward a login/connection error or the raw status.
  const lines = text.split(/\r?\n/).map(line => line.replace(/^\*/, ''));
  const get = (key: string) => lines.find(line => line.toLowerCase().startsWith(key + ':'))?.slice(key.length + 1).trim();
  const login = get('login') ?? get('login state');
  const firewall = get('firewall') ?? get('firewall state');
  const internet = (get('internet') ?? get('internet connectivity'))?.toLowerCase();
  const connection = get('connection') ?? get('connect state') ?? '';
  const interference = /(?:\[Network interference\]|\(network interference detected\))$/i;
  const checking = /\(checking the connection\)$/i;
  const pending = checking.test(connection) || connection.startsWith('*') || /^\*(?:Connect state|Connection):/im.test(text);
  const value = connection.replace(/^\*\s*/, '').replace(interference, '').replace(checking, '').trim();
  const connected = value.match(/^Connected(?:(?:\s*:\s*|\s+to\s+)(.+))?$/i);
  let state: Status['connection'] = 'unknown';
  if (/^Disconnected\b/i.test(value)) state = 'disconnected';
  else if (/^Disconnecting\b/i.test(value)) state = 'disconnecting';
  else if (/^Connecting\b/i.test(value)) state = 'connecting';
  else if (connected) state = 'connected';
  const match = get('protocol')?.match(/^([\w -]+):(\d+)$/);
  const loggedIn = /^Logged in$/i.test(login || '') ? true : /^Logged out$|^Not logged in$/i.test(login || '') ? false : null;
  const firewallState = /^Always On$/i.test(firewall || '') ? 'always_on' : /^On$/i.test(firewall || '') ? 'on' : /^Off$/i.test(firewall || '') ? 'off' : 'unknown';
  let validation: Status['validation'] = 'unknown';
  if (connected) {
    if (interference.test(connection)) validation = 'interference';
    else if (pending) validation = 'pending';
    else if (!/[)\]]$/.test(value)) validation = 'passed';
  }
  const warnings = [];
  if (validation === 'interference') warnings.push('Windscribe tunnel validation reports network interference.');
  if (validation === 'pending') warnings.push('Windscribe tunnel validation is pending.');
  if (/^Disconnected due to reaching WireGuard key limit\b/i.test(value)) warnings.push('Windscribe reached the WireGuard key limit.');
  if (loggedIn === null || firewallState === 'unknown' || (state === 'unknown' && loggedIn) || (connected && validation === 'unknown'))
    warnings.push('Some status fields are unavailable or unrecognized; CLI language/version may differ.');
  return {
    internet: internet === 'available' || internet === 'unavailable' ? internet : 'unknown',
    updateAvailableVersion: get('update')?.match(/^(.+?)\s+available$/i)?.[1] || get('update available') || null,
    loggedIn,
    firewall: firewallState,
    connection: state,
    location: connected?.[1]?.trim() || null,
    protocol: match?.[1]?.trim() || null,
    port: match ? Number(match[2]) : null,
    validation,
    warnings
  };
}

export function parsePorts(text: string) {
  const cleaned = text.trim();
  if (!/^\d+(?:\s*,\s*\d+)*$/.test(cleaned)) throw new CliError('UNRECOGNIZED_OUTPUT', 'Cannot recognize the CLI port list; no port was selected.');
  const ports = [...new Set(cleaned.split(',').map(Number))];
  if (ports.some(p => p < 1 || p > 65535)) throw new CliError('UNRECOGNIZED_OUTPUT', 'CLI returned an invalid port list.');
  return ports;
}

export const statusSchema = z.object({
  internet: z.enum(['available', 'unavailable', 'unknown']), loggedIn: z.boolean().nullable(),
  updateAvailableVersion: z.string().nullable(),
  firewall: z.enum(['on', 'off', 'always_on', 'unknown']),
  connection: z.enum(['connected', 'disconnected', 'connecting', 'disconnecting', 'unknown']),
  location: z.string().nullable(), protocol: z.string().nullable(), port: z.number().int().nullable(),
  validation: z.enum(['passed', 'pending', 'interference', 'unknown']), warnings: z.array(z.string())
});
export const resultSchema = z.object({
  ok: z.boolean(), action: z.string(),
  status: statusSchema.optional(), ports: z.array(z.number().int()).optional(),
  locations: z.array(z.string()).optional(), uiRequired: z.boolean().optional(),
  verified: z.boolean().optional(), requestedLocation: z.string().optional(),
  message: z.string().optional(),
  ip: z.string().optional(), ipKind: z.enum(['public', 'vpn']).optional(),
  usage: z.object({ used: z.string(), total: z.string() }).optional(),
  cli: z.object({ version: z.string(), commands: z.array(z.string()), platform: z.string(), interactiveLoginRequired: z.boolean() }).optional(),
  presets: z.array(z.string()).optional(),
  error: z.object({ code: z.string(), message: z.string() }).optional()
});

const protocols: Record<string, string> = { wireguard: 'wireguard', ikev2: 'ikev2', udp: 'udp', tcp: 'tcp', stealth: 'stealth', wstunnel: 'wstunnel', openvpnudp: 'udp', openvpntcp: 'tcp' };
const normalizedProtocol = (p: string | null) => protocols[(p || '').toLowerCase().replace(/[^a-z0-9]/g, '')];

export class WindscribeService {
  readonly cli: Pick<WindscribeCli, 'run'>;
  readonly executor: SerialExecutor;
  readonly pollMs: number;
  readonly verifyMs: number;
  readonly platform: NodeJS.Platform;
  readonly parseStatus = parseStatus;

  constructor({ cli = new WindscribeCli(), executor = new SerialExecutor(), pollMs = 1000, verifyMs = 20000, platform = process.platform }: Partial<Pick<WindscribeService, "cli" | "executor" | "pollMs" | "verifyMs" | "platform">> = {}) {
    this.cli = cli;
    this.executor = executor;
    this.pollMs = pollMs;
    this.verifyMs = verifyMs;
    this.platform = platform;
  }
  async status(signal: AbortSignal) { return parseStatus(await this.cli.run(['status'], signal)); }
  async call(action: string, input: unknown, signal?: AbortSignal): Promise<ToolResult> {
    try {
      return await this.executor.run(inner => this.perform(action, input, inner), signal);
    } catch (e) {
      const error = e instanceof z.ZodError ? { code: 'INVALID_ARGUMENT', message: 'Arguments failed validation; no command was run.' }
        : e instanceof CliError ? { code: e.code, message: e.message }
          : e instanceof Error && e.name === 'AbortError' ? { code: 'CANCELLED', message: 'Request cancelled. A submitted change may still be in progress; check status.' }
          : { code: 'INTERNAL_ERROR', message: 'The operation could not complete. Check status before retrying a change.' };
      return { ok: false, action, error };
    }
  }
  private async perform(action: string, input: unknown, signal: AbortSignal): Promise<ToolResult> {
    const featureResult = await handleFeature(this, action, input, signal);
    if (featureResult !== undefined) return featureResult;
    const run = (args: string[]) => this.cli.run(args, signal);
    if (action === 'get_status') {
      emptySchema.parse(input);
      const status = await this.status(signal);
      const recognized = status.connection !== 'unknown' || status.loggedIn === false;
      return { ok: recognized, action, status,
        ...(!recognized ? { error: { code: 'UNRECOGNIZED_OUTPUT', message: 'CLI status could not be interpreted; no settings changed.' } } : {}) };
    }
    if (action === 'list_ports') {
      const { protocol } = portsSchema.parse(input);
      this.checkPlatform(protocol);
      return { ok: true, action, ports: parsePorts(await run(['ports', protocol])) };
    }
    if (action === 'show_locations') {
      const { kind } = locationsSchema.parse(input);
      const args = kind === 'all' ? ['locations'] : ['locations', kind === 'favorites' ? 'fav' : 'static'];
      const output = (await run(args)).trim();
      if (!output) return { ok: true, action, locations: [], uiRequired: true, message: 'The desktop CLI may have opened the location picker. Empty output is not an empty server list; check Windscribe.' };
      // Best/static rows have two columns; regular rows have three. Keep IP suffixes.
      const locations = output.split(/\r?\n/).map(l => l.trim()).filter(l => /^[^\r\n]+ - [^\r\n]+$/.test(l) && !/^\(?Device name:/i.test(l));
      if (!locations.length) throw new CliError('UNRECOGNIZED_OUTPUT', 'Location output is not in the documented format; inspect the Windscribe picker.');
      return { ok: true, action, locations, uiRequired: false };
    }
    let args, desired, selection;
    if (action === 'connect') {
      selection = connectSchema.parse(input);
      this.checkPlatform(selection.protocol);
      if (selection.port && selection.protocol) {
        const ports = parsePorts(await run(['ports', selection.protocol]));
        if (!ports.includes(selection.port)) throw new CliError('INVALID_PORT', 'Requested port is not supported for this protocol; no connection change was made.');
      }
      args = ['connect', '-n', ...(selection.mode === 'last' ? [] : selection.mode === 'static' ? ['static', selection.location] : [selection.location])];
      if (selection.protocol) args.push(selection.protocol + (selection.port ? `:${selection.port}` : ''));
      desired = 'connected';
    } else if (action === 'disconnect') {
      emptySchema.parse(input); args = ['disconnect', '-n']; desired = 'disconnected';
    } else if (action === 'set_firewall') {
      const { enabled } = firewallSchema.parse(input); desired = enabled ? 'on' : 'off'; args = ['firewall', desired];
    } else throw new CliError('UNKNOWN_TOOL', 'Unknown Windscribe operation.');

    const before = await this.status(signal);
    if (action === 'connect' && before.loggedIn !== true)
      throw new CliError('LOGIN_REQUIRED', 'A verified login is required. Sign in through the Windscribe app.');
    // Signed-out status omits the connection field, but firewall control is
    // still available. Only VPN connection changes require that field.
    if (before.firewall === 'unknown' || action !== 'set_firewall' && before.connection === 'unknown')
      throw new CliError('UNRECOGNIZED_OUTPUT', 'Required connection or firewall state is unrecognized. No change was submitted.');
    if (action === 'set_firewall' && desired === 'off' && before.firewall === 'always_on')
      throw new CliError('FIREWALL_POLICY', 'Always On policy prevents disabling the firewall.');
    if ((action === 'disconnect' && before.connection === desired) ||
        (action === 'set_firewall' && (before.firewall === desired || desired === 'on' && before.firewall === 'always_on')))
      return { ok: true, action, status: before, verified: true, message: 'Already in the requested state; no change submitted.' };
    await run(args);
    const deadline = Date.now() + this.verifyMs;
    let status;
    // A non-blocking connect can acknowledge a switch before the old tunnel
    // starts disconnecting. An identical snapshot cannot verify the switch.
    let awaitingSwitch = action === 'connect' && before.connection === 'connected';
    do {
      if (signal.aborted) throw new CliError('CANCELLED', 'Verification cancelled; the VPN change may still be in progress.');
      status = await this.status(signal);
      if (status.connection !== 'unknown' && (status.connection !== 'connected' ||
          status.validation === 'pending' || (status.location && status.location !== before.location) ||
          (status.protocol && status.protocol !== before.protocol) || (status.port && status.port !== before.port)))
        awaitingSwitch = false;
      if (action === 'connect' && status.validation === 'interference') break;
      const matches = action === 'set_firewall' ? status.firewall === desired || desired === 'on' && status.firewall === 'always_on'
        : status.connection === desired && (action !== 'connect' || (!awaitingSwitch && status.validation === 'passed'));
      if (matches) {
        if (selection?.protocol && normalizedProtocol(status.protocol) !== selection.protocol)
          return { ok: false, action, status, verified: false, error: { code: 'PROTOCOL_MISMATCH', message: 'Connected, but the requested protocol could not be verified. No alternate connection attempted.' } };
        if (selection?.port && status.port !== selection.port)
          return { ok: false, action, status, verified: false, error: { code: 'PORT_MISMATCH', message: 'Connected, but the actual port differs from the requested port.' } };
        if (action === 'disconnect' && status.firewall !== before.firewall)
          return { ok: false, action, status, verified: false, error: { code: 'FIREWALL_CHANGED', message: 'Disconnected, but Windscribe changed the firewall state. No firewall command was issued.' } };
        return { ok: true, action, status, verified: true,
          ...(selection ? { requestedLocation: selection.mode === 'last' ? 'last' : selection.location, message: 'Connection and requested protocol/port verified. The observed location is reported separately; CLI aliases, static IPs and best/last selection prevent exact destination verification.' } : {}) };
      }
      if (Date.now() >= deadline) break;
      await delay(this.pollMs, undefined, { signal });
    } while (Date.now() <= deadline);
    return { ok: false, action, status, verified: false, error: {
      code: status?.validation === 'interference' ? 'NETWORK_INTERFERENCE' : 'VERIFICATION_TIMEOUT',
      message: 'The requested state was not verified. The change may still be in progress; check status before retrying. No rollback was attempted.'
    } };
  }
  checkPlatform(protocol?: string) {
    if (protocol === 'ikev2' && this.platform === 'linux') throw new CliError('UNSUPPORTED_PROTOCOL', 'IKEv2 is only available on Windows and macOS.');
  }
}
