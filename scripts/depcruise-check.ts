import { spawnSync } from 'node:child_process';
import { checkDepcruiseOutput } from './depcruise-report.js';

const args = ['exec', 'depcruise', 'packages', '--config', '.dependency-cruiser.mjs', '-T', 'json'];
const result = spawnSync('pnpm', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
if (result.error) throw result.error;

const output = `${result.stdout}${result.stderr}`;
const problems = checkDepcruiseOutput(output);
console.log([output, ...problems].join('\n'));
if (problems.length > 0) process.exitCode = 1;
