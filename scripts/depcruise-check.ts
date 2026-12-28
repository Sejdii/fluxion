import { spawnSync } from 'node:child_process';
import { checkDepcruiseOutput } from '#scripts/depcruise-report.ts';

const args = ['exec', 'depcruise', 'packages', '--config', '.dependency-cruiser.mjs', '-T', 'json'];
const result = spawnSync('pnpm', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
if (result.error) throw result.error;

const lines = checkDepcruiseOutput(`${result.stdout}${result.stderr}`);
for (const line of lines) console.log(line);
if (lines.length > 0) process.exitCode = 1;
