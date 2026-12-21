import { lstat } from 'node:fs/promises';
import { createConnection } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { Status, ToolResult } from './service.ts';

// Windscribe v2.24.6 and v2.25.8: IPC::Connection framing is native little-endian on
// macOS. CliCommands::State uses QDataStream (big-endian, UTF-16 strings).
// This adapter can only request state. It never starts a process.
const requestId = Buffer.from('CliCommands::GetState');
const responseId = Buffer.from('CliCommands::State');
const limit = 256 * 1024;

export function decodeStatus(data: Buffer): Status {
  // ConnectState kept its version when 2.25 added connectErrorDetail.
  // Require exactly one complete matching layout instead of guessing offsets.
  const matches: Status[] = [];
  for (const extended of [false, true]) {
    try { matches.push(decodeLayout(data, extended)); } catch { /* incompatible layout */ }
  }
  if (matches.length !== 1) throw new Error('Unsupported Windscribe state');
  return matches[0];
}

function decodeLayout(data: Buffer, extended: boolean): Status {
  let pos = 0;
  function check(valid: boolean) {
    if (!valid) throw new Error('Invalid Windscribe state');
  }
  function uint() {
    const value = data.readUInt32BE(pos);
    pos += 4;
    return value;
  }
  function flag() {
    const value = data.readUInt8(pos++);
    check(value <= 1);
    return value === 1;
  }
  function string(read = false) {
    const size = uint();
    if (size === 0xffffffff) return '';
    check(size % 2 === 0 && size <= data.length - pos);
    pos += size;
    if (!read) return '';
    check(size <= 1024);
    return Buffer.from(data.subarray(pos - size, pos)).swap16().toString('utf16le');
  }
  function location(read = false) {
    check(uint() === 1); // LocationID version
    pos += 8; // type and numeric ID
    return string(read);
  }
  string(); // language
  const internet = flag() ? 'available' : 'unavailable';
  const login = uint();
  check(login <= 3);
  uint(); string(); // skip login error and message
  check(uint() === 1); // ConnectState version
  const connection = (['disconnected', 'connected', 'connecting', 'disconnecting'] as const)[uint()];
  check(!!connection);
  pos += 8; // disconnect reason and error
  location();
  if (extended) string(); // connectErrorDetail
  flag(); string(); string(); // skip captcha and connection ID
  const protocol = ['ikev2', 'udp', 'tcp', 'stealth', 'wstunnel', 'wireguard'][uint()];
  const port = uint();
  const tunnel = uint();
  const connected = connection === 'connected';
  const city = location(connected);
  const firewall = flag();
  const alwaysOn = flag();
  pos += 12; // update state, error, progress
  string(); // update path
  const update = string(true);
  pos += 16; // skip both traffic counters
  string(); // skip IP without decoding
  if (extended) pos += 4; // connectRequestCount
  check(pos === data.length);
  check(tunnel <= 2 && !/[\x00-\x1f]/.test(city));
  const validation = connected ? (['pending', 'passed', 'interference'] as const)[tunnel] : 'unknown';
  return {
    internet, loggedIn: login === 3 ? true : login === 0 ? false : null,
    connection, validation, location: city || null,
    firewall: alwaysOn ? 'always_on' : firewall ? 'on' : 'off',
    protocol: connected && protocol ? protocol : null,
    port: connected && protocol && port > 0 && port <= 65535 ? port : null,
    updateAvailableVersion: /^\d+(?:\.\d+){1,4}$/.test(update) ? update : null,
    warnings: validation === 'interference' ? ['Windscribe reports network interference.']
      : validation === 'pending' ? ['Windscribe tunnel validation is pending.'] : []
  };
}

export async function macStatus(signal: AbortSignal): Promise<ToolResult> {
  return readStateSocket(join(homedir(), 'Library/Application Support/Windscribe/ipc/windscribe-localipc.sock'), signal);
}

export async function readStateSocket(path: string, signal: AbortSignal): Promise<ToolResult> {
  const action = 'get_status';
  const started = performance.now();
  let stage = 'socket lookup';
  let socketMode: string | null = null;
  let ownerMatches: boolean | null = null;
  let bytesReceived = 0;
  // Never include the OS error message, actual home path, or reply bytes.
  function failure(reason: string, error?: unknown, code = 'APP_ACCESS'): ToolResult {
    const system = error instanceof Error ? error as NodeJS.ErrnoException : undefined;
    const diagnostics = {
      transport: 'mac-status-v1', platform: process.platform, arch: process.arch,
      runtime: process.versions.bun ? 'bun-' + process.versions.bun : 'node-' + process.versions.node,
      stage, reason, errno: typeof system?.errno === 'number' ? system.errno : null,
      syscall: ['lstat', 'connect', 'read', 'write'].includes(system?.syscall ?? '') ? system?.syscall : null,
      socketMode, ownerMatches, bytesReceived, elapsedMs: Math.round(performance.now() - started)
    };
    return { ok: false, action, error: { code,
      message: `Windscribe status failed (${stage}: ${reason}). No app was launched.` }, diagnostics };
  }
  function systemFailure(error: unknown) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    return failure(typeof code === 'string' && /^(EPERM|EACCES|ENOENT|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTDIR|ENAMETOOLONG|EPIPE|ENOBUFS|EMFILE|EAGAIN)$/.test(code)
      ? code : 'unavailable', error);
  }
  try {
    if (signal.aborted) return failure('cancelled');
    const stat = await lstat(path);
    socketMode = (stat.mode & 0o777).toString(8);
    ownerMatches = stat.uid === process.getuid?.();
    if (!stat.isSocket()) return failure('not a socket');
    if (!ownerMatches || (stat.mode & 0o077)) return failure('unsafe ownership or permissions');
    if (signal.aborted) return failure('cancelled');
    stage = 'socket connect';
    return await new Promise<ToolResult>((resolve) => {
      const socket = createConnection({ path });
      let finished = false;
      const stop = () => finish(failure('cancelled'));
      const timer = setTimeout(() => finish(failure('timeout')), 3000);
      function finish(result: ToolResult) {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        signal.removeEventListener('abort', stop);
        socket.destroy();
        resolve(result);
      }
      signal.addEventListener('abort', stop, { once: true });
      socket.once('error', error => finish(systemFailure(error)));
      socket.once('close', () => finish(failure('closed early')));
      socket.once('connect', () => {
        stage = 'socket response';
        const header = Buffer.alloc(8);
        header.writeUInt32LE(requestId.length, 4);
        socket.write(Buffer.concat([header, requestId]));
      });
      const frame = Buffer.alloc(limit);
      let used = 0;
      socket.on('data', (part: Buffer) => {
        try {
          bytesReceived += part.length;
          if (used + part.length > limit) throw new Error();
          used += part.copy(frame, used);
          if (used < 8) return;
          const end = 8 + responseId.length + frame.readUInt32LE(0);
          if (frame.readUInt32LE(4) !== responseId.length || end > limit) throw new Error();
          if (used < end) return;
          if (!frame.subarray(8, 8 + responseId.length).equals(responseId)) throw new Error();
          stage = 'decode state';
          const status = decodeStatus(frame.subarray(8 + responseId.length, end));
          finish({ ok: true, action, status });
        } catch {
          finish(failure('unsupported frame or state layout', undefined, 'UNRECOGNIZED_OUTPUT'));
        }
      });
    });
  } catch (error) { return systemFailure(error); }
}
