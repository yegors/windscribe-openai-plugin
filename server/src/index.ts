import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from './server.ts';
import { callOnce } from './command.ts';

async function main(argv: string[]) {
  if (argv.length) {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    process.once('SIGINT', cancel);
    process.once('SIGTERM', cancel);
    const result = await callOnce(argv, controller.signal);
    process.stdout.write(JSON.stringify(result) + '\n');
    if (!result.ok) process.exitCode = 1;
    return;
  }

  const server = createServer();
  let closing = false;
  async function shutdown() {
    if (closing) return;
    closing = true;
    await server.close();
  }
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  // Protocol messages only on stdout. Never log CLI output or credentials.
  await server.connect(new StdioServerTransport());
}

main(process.argv.slice(2)).catch(() => {
  process.stderr.write('Windscribe operation failed. Check status before retrying a change.\n');
  process.exitCode = 1;
});
