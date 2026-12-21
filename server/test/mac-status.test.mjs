import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { mkdtemp, chmod, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { decodeStatus, readStateSocket } from '../src/mac-status.ts';

const uint = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
const str = s => Buffer.concat([uint(s.length * 2), Buffer.from(s, 'utf16le').swap16()]);
const nil = uint(0xffffffff);
const loc = city => Buffer.concat([uint(1), uint(1), uint(9), str(city)]);
function state(extra = false, detail = nil) {
  return Buffer.concat([str('en'), Buffer.of(1), uint(3), uint(0), nil,
    uint(1), uint(1), uint(0), uint(0), loc('unused'), ...(extra ? [detail] : []),
    Buffer.of(0), nil, str('private'), uint(5), uint(443), uint(1), loc('München'),
    Buffer.of(1, 1), Buffer.alloc(12), nil, str('2.25.8'), Buffer.alloc(16), str('192.0.2.1'), ...(extra ? [uint(0)] : [])]);
}

test('Mac status decodes both layouts without exposing account data', () => {
  for (const extra of [false, true]) {
    const status = decodeStatus(state(extra));
    assert.equal(status.location, 'München');
    assert.equal(status.firewall, 'always_on');
    assert.equal(status.validation, 'passed');
    assert.equal(status.protocol, 'wireguard');
    assert.equal(status.updateAvailableVersion, '2.25.8');
    assert.doesNotMatch(JSON.stringify(status), /private|192\.0\.2\.1/);
  }
  assert.equal(decodeStatus(state(true, str('private detail'))).protocol, 'wireguard');
  assert.throws(() => decodeStatus(state(true).subarray(0, -1)));
  assert.throws(() => decodeStatus(state().subarray(0, 50)));
  assert.throws(() => decodeStatus(Buffer.alloc(100)));
});

test('Mac status sends only GetState, handles split frames and missing sockets', { skip: process.platform === 'win32' }, async () => {
  const dir = await mkdtemp('/tmp/ws-status-');
  const path = dir + '/socket';
  const signal = new AbortController().signal;
  const server = createServer(socket => {
    let request = Buffer.alloc(0);
    socket.on('data', chunk => {
      request = Buffer.concat([request, chunk]);
      if (request.length < 29) return;
      assert.equal(request.readUInt32LE(), 0);
      assert.equal(request.readUInt32LE(4), 21);
      assert.equal(request.subarray(8).toString(), 'CliCommands::GetState');
      const id = Buffer.from('CliCommands::State');
      const header = Buffer.alloc(8);
      header.writeUInt32LE(state().length);
      header.writeUInt32LE(id.length, 4);
      socket.write(header);
      setTimeout(() => socket.end(Buffer.concat([id, state()])), 10);
    });
  });
  try {
    const missing = await readStateSocket(path, signal);
    assert.equal(missing.error.code, 'APP_ACCESS');
    assert.equal(missing.diagnostics.stage, 'socket lookup');
    assert.equal(missing.diagnostics.reason, 'ENOENT');
    assert.equal(missing.diagnostics.bytesReceived, 0);
    assert.equal(JSON.stringify(missing).includes(dir), false);
    server.listen(path);
    await once(server, 'listening');
    await chmod(path, 0o777);
    const unsafe = await readStateSocket(path, signal);
    assert.equal(unsafe.diagnostics.socketMode, '777');
    assert.equal(unsafe.diagnostics.reason, 'unsafe ownership or permissions');
    await chmod(path, 0o700);
    assert.equal((await readStateSocket(path, signal)).status?.location, 'München');
  } finally {
    server.close();
    await rm(dir, { recursive: true, force: true });
  }
});
