import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Built once at deploy time into a static file at /sw.js.
export const dynamic = 'force-static';

export function GET() {
  const source = readFileSync(join(process.cwd(), 'service-worker/sw.js'), 'utf8');
  // The build id makes each deploy's worker different, so browsers detect updates.
  const body = `const VERSION = ${JSON.stringify(process.env.NEXT_PUBLIC_BUILD_ID)};\n${source}`;
  return new Response(body, {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });
}
