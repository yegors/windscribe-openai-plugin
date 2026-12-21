import { macStatus } from './mac-status.ts';
import { emptySchema, WindscribeService, type ToolResult } from './service.ts';

// One request per process. Only the read-only Mac socket query skips the CLI lock.
// Never accept raw CLI arguments or log the request.
export async function callOnce(
  argv: string[], signal: AbortSignal, service = new WindscribeService(), readStatus = macStatus
): Promise<ToolResult> {
  const [flag, action, json] = argv;
  const invalid = {
    ok: false, action: 'invalid',
    error: { code: 'INVALID_ARGUMENT', message: 'Expected --call TOOL JSON_OBJECT.' }
  };
  if (argv.length !== 3 || flag !== '--call' || !/^[a-z_]{1,48}$/.test(action) || json.length > 4096)
    return invalid;
  let input: unknown;
  try { input = JSON.parse(json); } catch { return invalid; }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid;
  // In a restricted macOS Work shell even status can launch a second GUI
  // process that aborts in AppKit. Reject before any CLI discovery or spawn.
  if (service.platform === 'darwin') {
    if (action === 'get_status') {
      if (!emptySchema.safeParse(input).success) return invalid;
      return readStatus(signal);
    }
    return {
      ok: false, action,
      error: {
        code: 'APP_ACCESS',
        message: 'Only read-only status is available through the macOS terminal fallback. Use a local Windscribe MCP tool or the app. No command was run.'
      }
    };
  }
  return service.call(action, input, signal);
}
