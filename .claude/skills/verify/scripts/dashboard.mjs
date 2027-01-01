import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { copyLocalCache } from './local-cache.mjs';

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const START_TIMEOUT = 60_000;

function printedUrl(server) {
  let timer;
  const url = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('The dashboard printed no URL in time')), START_TIMEOUT);
    createInterface({ input: server.stdout }).on('line', (line) => {
      const match = line.match(/^Fluxion dashboard: (\S+)/);
      if (match) resolve(match[1]);
    });
    server.once('error', reject);
    server.once('close', () => reject(new Error('The dashboard stopped before printing its URL')));
  });
  return url.finally(() => clearTimeout(timer));
}

export async function startDashboard() {
  const home = await mkdtemp(path.join(tmpdir(), 'fluxion-verify-'));
  let server;
  const discard = () => {
    server?.kill();
    rmSync(home, { recursive: true, force: true });
  };
  process.once('exit', discard);
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => process.exit(1));
  await copyLocalCache(ROOT, home);
  server = spawn(process.execPath, ['--import', 'tsx', 'packages/cli/src/bin.ts', '--port', '0', '--no-open'], {
    cwd: ROOT,
    env: { ...process.env, FLUXION_HOME: home },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const closed = new Promise((resolve) => server.once('close', resolve));
  const stop = async () => {
    server.kill();
    await closed;
    discard();
  };
  try {
    return { url: await printedUrl(server), [Symbol.asyncDispose]: stop };
  } catch (error) {
    await stop();
    throw error;
  }
}
