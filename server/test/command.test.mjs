import test from 'node:test';
import assert from 'node:assert/strict';
import { callOnce } from '../src/command.ts';
import { WindscribeService } from '../src/service.ts';
import { SerialExecutor } from '../src/cli.ts';

function fixture(platform = 'linux', readStatus) {
  const calls = [];
  const cli = { async run(args) {
    calls.push(args);
    const state = calls.length > 2 ? 'Connected: Toronto' : 'Disconnected';
    return 'Login state: Logged in\nFirewall state: Off\nConnect state: ' + state;
  } };
  const service = new WindscribeService({ platform, cli, executor: new SerialExecutor({ useLock: false }), verifyMs: 0 });
  return { calls, invoke: args => callOnce(args, new AbortController().signal, service, readStatus) };
}

test('one-shot command rejects raw arguments, invalid input and unknown actions before execution', async () => {
  const { calls, invoke } = fixture();
  for (const args of [['connect'], ['--call', 'connect'], ['--call', 'connect', '{}', 'extra'],
    ['--call', 'connect', 'null'], ['--call', 'connect', '{'], ['--call', 'logs', '{}'],
    ['--call', 'connect', '{"location":";echo SECRET"}'], ['--call', 'get_status', '{"executable":"SECRET"}']]) {
    const result = await invoke(args);
    assert.equal(result.ok, false);
    assert.doesNotMatch(JSON.stringify(result), /SECRET/);
  }
  assert.deepEqual(calls, []);
});

test('one-shot connect uses service preflight and verification exactly once with a fake CLI', async () => {
  const { calls, invoke } = fixture();
  const result = await invoke(['--call', 'connect', '{"location":"best"}']);
  assert.equal(result.verified, true);
  assert.deepEqual(calls, [['status'], ['connect', '-n', 'best'], ['status']]);
});

test('macOS refuses non-status one-shot commands before CLI access', async () => {
  const { calls, invoke } = fixture('darwin');
  for (const action of ['get_cli_info', 'connect', 'disconnect']) {
    const result = await invoke(['--call', action, '{}']);
    assert.equal(result.ok, false);
    assert.equal(result.error.code, 'APP_ACCESS');
  }
  assert.deepEqual(calls, []);
});

test('macOS status uses only the socket and never retries blocked access through the CLI', async () => {
  let reads = 0;
  const { calls, invoke } = fixture('darwin', async () => {
    reads++;
    return { ok: false, action: 'get_status', error: { code: 'APP_ACCESS' } };
  });
  assert.equal((await invoke(['--call', 'get_status', '{"extra":true}'])).error.code, 'INVALID_ARGUMENT');
  assert.equal((await invoke(['--call', 'get_status', '{}'])).error.code, 'APP_ACCESS');
  assert.equal(reads, 1);
  assert.deepEqual(calls, []);
});
