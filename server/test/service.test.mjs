import test from 'node:test';
import assert from 'node:assert/strict';
import { WindscribeService, parseStatus, parsePorts } from '../src/service.ts';
import { SerialExecutor, CliError } from '../src/cli.ts';

const disconnected = 'Internet connectivity: available\nLogin state: Logged in\nFirewall state: Off\nConnect state: Disconnected\nPublic IP: 192.0.2.10\nData usage: SECRET';
const connected = 'Internet connectivity: available\nLogin state: Logged in\nFirewall state: Off\nConnect state: Connected: Toronto\nProtocol: WireGuard:443';
// Windscribe 2.25.8 formats status as aligned label/value pairs.
const current = [
  'Login:       Logged in', 'Connection:  Connected to Boston - Harvard',
  'Protocol:    WireGuard:443', 'IP:          192.0.2.1 (VPN)',
  'Firewall:    Off', 'Data usage:  1.25 GB / Unlimited',
  'Internet:    Available', 'Update:      2.26.0 available'
].join('\r\n');
function fixture(replies) {
  const calls = [];
  const cli = { async run(args) {
    calls.push(args);
    assert.ok(replies.length, 'Unexpected CLI call');
    const reply = replies.shift();
    if (reply instanceof Error) throw reply;
    return reply;
  } };
  return { calls, service: new WindscribeService({ cli, executor: new SerialExecutor({ useLock: false }), pollMs: 1, verifyMs: 1000 }) };
}

test('status omits IP and account usage, preserves unknowns and tunnel qualifiers', () => {
  const status = parseStatus(disconnected);
  assert.equal(status.connection, 'disconnected');
  assert.equal(status.loggedIn, true);
  assert.ok(!JSON.stringify(status).includes('192.0.2.10'));
  assert.ok(!JSON.stringify(status).includes('SECRET'));
  assert.equal(parseStatus(connected.replace('Connected:', '*Connected:')).validation, 'pending');
  assert.equal(parseStatus(connected.replace('Toronto', 'Toronto [Network interference]')).validation, 'interference');
  assert.equal(parseStatus('unknown localized text').connection, 'unknown');
  assert.equal(parseStatus('unknown localized text').loggedIn, null);
});
test('aligned CLI status returns only operational fields, including the actual city and update', async () => {
  const result = await fixture([current]).service.call('get_status', {});
  assert.deepEqual(result, { ok: true, action: 'get_status', status: {
    connection: 'connected', location: 'Boston - Harvard', validation: 'passed', loggedIn: true,
    firewall: 'off', protocol: 'WireGuard', port: 443, internet: 'available',
    updateAvailableVersion: '2.26.0', warnings: []
  } });
  const loggedOut = parseStatus('Login:     Logged out\nFirewall:  Always On\nInternet:  Unavailable');
  assert.equal(loggedOut.loggedIn, false);
  assert.equal(loggedOut.connection, 'unknown');
  assert.equal(loggedOut.internet, 'unavailable');
  assert.equal(loggedOut.firewall, 'always_on');
  assert.deepEqual(loggedOut.warnings, []);
  assert.equal(parseStatus('Connection:  Connecting to Boston - Harvard').connection, 'connecting');
  assert.equal(parseStatus('Connection:  Disconnecting').connection, 'disconnecting');
  assert.equal(parseStatus('Connection:  Connected (checking the connection)').location, null);
  assert.equal(parseStatus('Connection:  Connected to Boston (unreported test)').validation, 'unknown');
});
test('aligned connection checks gate verification and never reissue the change', async () => {
  const idle = 'Login: Logged in\nConnection: Disconnected\nFirewall: Off\nInternet: Available';
  const pending = current.replace('Harvard', 'Harvard (checking the connection)');
  const failed = current.replace('Harvard', 'Harvard (network interference detected)');
  assert.equal(parseStatus(pending).validation, 'pending');
  const a = fixture([idle, '', pending, current]);
  assert.equal((await a.service.call('connect', {location: 'Harvard'})).verified, true);
  assert.deepEqual(a.calls, [['status'], ['connect', '-n', 'Harvard'], ['status'], ['status']]);
  const b = fixture([idle, '', failed]);
  const result = await b.service.call('connect', { location: 'Harvard' });
  assert.equal(result.error.code, 'NETWORK_INTERFERENCE');
  assert.equal(result.status.location, 'Boston - Harvard');
  assert.equal(result.status.validation, 'interference');
  assert.equal(result.verified, false);
  const c = fixture([idle.replace('Firewall: Off', 'Firewall: Always On')]);
  assert.equal((await c.service.call('set_firewall', { enabled: false })).error.code, 'FIREWALL_POLICY');
  assert.deepEqual(c.calls, [['status']]);
});
test('an unchanged old tunnel cannot verify a non-blocking location switch', async () => {
  const switched = current.replace('Boston - Harvard', 'Toronto - Example');
  const a = fixture([current, '', current, switched]);
  const result = await a.service.call('connect', { location: 'Toronto' });
  assert.equal(result.verified, true);
  assert.equal(result.status.location, 'Toronto - Example');
  assert.deepEqual(a.calls, [['status'], ['connect', '-n', 'Toronto'], ['status'], ['status']]);
  const b = fixture([current, '', current]);
  b.service.verifyMs = 0;
  const stale = await b.service.call('connect', { location: 'Toronto' });
  assert.equal(stale.verified, false);
  assert.equal(stale.error.code, 'VERIFICATION_TIMEOUT');
  assert.equal(stale.status.location, 'Boston - Harvard');
});
test('static location output never includes the device name, even when it contains a dash', async () => {
  for (const heading of ['Device name: Person - laptop', '(Device name: Person - laptop)']) {
    const { service } = fixture([heading + '\n\nParis - 192.0.2.99']);
    assert.deepEqual((await service.call('show_locations', { kind: 'static' })).locations, ['Paris - 192.0.2.99']);
  }
});
test('ports require an actual port list, never infer numbers from error prose', () => {
  assert.deepEqual(parsePorts('443, 80, 443\n'), [443, 80]);
  assert.throws(() => parsePorts('Error 443: access denied'), CliError);
});
test('hostile location and invalid protocol/port shapes cause no execution', async () => {
  for (const input of [{ location: '-n' }, { location: 'Toronto; whoami' }, { location: 'Toronto\nlogout' }, { protocol: 'bogus' }, { port: 443 }, { location: 'best', arbitrary: 'logout' }]) {
    const { service, calls } = fixture([]);
    assert.equal((await service.call('connect', input)).error.code, 'INVALID_ARGUMENT');
    assert.equal(calls.length, 0);
  }
});
test('unsupported explicit port is rejected before mutation', async () => {
  const { service, calls } = fixture(['443, 80']);
  const result = await service.call('connect', { protocol: 'wireguard', port: 999 });
  assert.equal(result.error.code, 'INVALID_PORT');
  assert.deepEqual(calls, [['ports', 'wireguard']]);
});
test('connect passes separate arguments and waits for tunnel validation', async () => {
  const { service, calls } = fixture(['443, 80', disconnected, '', connected.replace('Connected:', '*Connected:'), connected]);
  const result = await service.call('connect', { location: 'Toronto', protocol: 'wireguard', port: 443 });
  assert.equal(result.ok, true); assert.equal(result.verified, true);
  assert.equal(result.status.location, 'Toronto');
  assert.deepEqual(calls[2], ['connect', '-n', 'Toronto', 'wireguard:443']);
  assert.equal(calls.filter(c => c[0] === 'connect').length, 1);
});
test('connect requires verified login', async () => {
  const { service, calls } = fixture([disconnected.replace('Logged in', 'Logged out')]);
  assert.equal((await service.call('connect', {})).error.code, 'LOGIN_REQUIRED');
  assert.deepEqual(calls, [['status']]);
});
test('signed-out status permits explicit firewall control and rejects connecting', async () => {
  const signedOut = 'Login state: Logged out\nFirewall state: On';
  const a = fixture([signedOut, '', signedOut.replace('On', 'Off')]);
  const result = await a.service.call('set_firewall', { enabled: false });
  assert.equal(result.ok, true);
  assert.equal(result.verified, true);
  assert.equal(result.status.loggedIn, false);
  assert.deepEqual(a.calls, [['status'], ['firewall', 'off'], ['status']]);

  const b = fixture([signedOut]);
  assert.equal((await b.service.call('connect', {})).error.code, 'LOGIN_REQUIRED');
  assert.deepEqual(b.calls, [['status']]);

  const c = fixture([signedOut.replace('On', 'Always On')]);
  assert.equal((await c.service.call('set_firewall', { enabled: false })).error.code, 'FIREWALL_POLICY');
  assert.deepEqual(c.calls, [['status']]);
});
test('protocol mismatch and network interference cannot report success', async () => {
  const a = fixture([disconnected, '', connected.replace('WireGuard', 'TCP')]);
  assert.equal((await a.service.call('connect', { protocol: 'wireguard' })).error.code, 'PROTOCOL_MISMATCH');
  const b = fixture([disconnected, '', connected.replace('Toronto', 'Toronto [Network interference]')]);
  assert.equal((await b.service.call('connect', {})).error.code, 'NETWORK_INTERFERENCE');
});
test('disconnect neither logs out nor changes firewall; detects app-side change', async () => {
  const { service, calls } = fixture([connected, '', disconnected]);
  assert.equal((await service.call('disconnect', {})).ok, true);
  assert.deepEqual(calls, [['status'], ['disconnect', '-n'], ['status']]);
  const b = fixture([connected.replace('Firewall state: Off', 'Firewall state: On'), '', disconnected]);
  assert.equal((await b.service.call('disconnect', {})).error.code, 'FIREWALL_CHANGED');
});
test('Always On cannot be disabled; already-on is idempotent', async () => {
  const value = disconnected.replace('Firewall state: Off', 'Firewall state: Always On');
  const a = fixture([value]);
  assert.equal((await a.service.call('set_firewall', { enabled: false })).error.code, 'FIREWALL_POLICY');
  assert.deepEqual(a.calls, [['status']]);
  const b = fixture([value]);
  assert.equal((await b.service.call('set_firewall', { enabled: true })).ok, true);
  assert.deepEqual(b.calls, [['status']]);
});
test('empty locations report GUI fallback; unrecognized status is an error', async () => {
  const a = fixture(['']);
  const result = await a.service.call('show_locations', {});
  assert.equal(result.uiRequired, true); assert.deepEqual(result.locations, []);
  const b = fixture(['random text']);
  assert.equal((await b.service.call('get_status', {})).error.code, 'UNRECOGNIZED_OUTPUT');
});
test('timeout after mutation does not blindly resubmit it', async () => {
  const { service, calls } = fixture([disconnected, new CliError('CLI_TIMEOUT', 'timeout')]);
  assert.equal((await service.call('connect', {})).error.code, 'CLI_TIMEOUT');
  assert.deepEqual(calls, [['status'], ['connect', '-n', 'best']]);
});
test('per-server queue serializes concurrent calls and releases after failure', async () => {
  const queue = new SerialExecutor({ useLock: false });
  const events = [];
  const a = queue.run(async () => { events.push('a'); await new Promise(r => setTimeout(r, 20)); events.push('b'); throw Error('test'); }).catch(() => {});
  const b = queue.run(async () => { events.push('c'); });
  await Promise.all([a, b]); assert.deepEqual(events, ['a', 'b', 'c']);
});

test('uncertain preflight state blocks every mutation', async () => {
  for (const [action, input] of [['connect', {}], ['disconnect', {}], ['set_firewall', { enabled: false }]]) {
    const { service, calls } = fixture([disconnected.replace('Firewall state: Off', 'Firewall state: unknown')]);
    assert.equal((await service.call(action, input)).error.code, 'UNRECOGNIZED_OUTPUT');
    assert.deepEqual(calls, [['status']]);
  }
});
test('firewall changes are verified; unsupported actual port fails verification', async () => {
  const a = fixture([disconnected, '', disconnected.replace('Firewall state: Off', 'Firewall state: On')]);
  assert.equal((await a.service.call('set_firewall', { enabled: true })).verified, true);
  assert.deepEqual(a.calls, [['status'], ['firewall', 'on'], ['status']]);
  const b = fixture(['443, 80', disconnected, '', connected.replace(':443', ':80')]);
  assert.equal((await b.service.call('connect', { protocol: 'wireguard', port: 443 })).error.code, 'PORT_MISMATCH');
});
test('verification deadline returns last status without repeating the change', async () => {
  const { service, calls } = fixture([disconnected, '', disconnected]);
  service.verifyMs = 0;
  const result = await service.call('connect', {});
  assert.equal(result.error.code, 'VERIFICATION_TIMEOUT');
  assert.equal(result.status.connection, 'disconnected');
  assert.deepEqual(calls, [['status'], ['connect', '-n', 'best'], ['status']]);
});
test('cancellation during verification sleep is reported without retry', async () => {
  const controller = new AbortController();
  let reads = 0;
  const calls = [];
  const cli = { async run(args) {
    calls.push(args);
    if (args[0] !== 'status') return '';
    if (++reads === 2) setTimeout(() => controller.abort(), 10);
    return disconnected;
  } };
  const service = new WindscribeService({ cli, executor: new SerialExecutor({ useLock: false }), pollMs: 1000 });
  assert.equal((await service.call('connect', {}, controller.signal)).error.code, 'CANCELLED');
  assert.deepEqual(calls, [['status'], ['connect', '-n', 'best'], ['status']]);
});
