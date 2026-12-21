import { writeNotices } from './notices.mjs';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, '../plugins/windscribe/server/dist');
await mkdir(dist, { recursive: true });
const result = await build({
  absWorkingDir: root, entryPoints: ['src/index.ts'], outfile: join(dist, 'server.cjs'),
  bundle: true, platform: 'node', format: 'cjs', target: 'node22',
  metafile: true, legalComments: 'eof'
});
await writeNotices(result.metafile.inputs, dist);
