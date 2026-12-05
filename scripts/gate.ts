import { spawnSync } from 'node:child_process';
import { appendFileSync, closeSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkDepcruiseOutput } from './depcruise-report.js';

const LOG_DIR = '.gate-logs';

interface Step {
  name: string;
  run: (log: string) => boolean;
}

function scriptStep(name: string, script: string): Step {
  return {
    name,
    run: (log) => {
      const fd = openSync(log, 'w');
      try {
        const result = spawnSync('pnpm', ['run', script], { stdio: ['ignore', fd, fd] });
        if (result.error) throw result.error;
        return result.status === 0;
      } finally {
        closeSync(fd);
      }
    },
  };
}

const dependencyCruiser: Step = {
  name: 'dependency-cruiser',
  run: (log) => {
    const args = ['exec', 'depcruise', 'packages', '--config', '.dependency-cruiser.mjs', '-T', 'json'];
    const result = spawnSync('pnpm', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const output = `${result.stdout}${result.stderr}`;
    writeFileSync(log, output);
    if (result.error) throw result.error;
    const problems = checkDepcruiseOutput(output);
    appendFileSync(log, ['', ...problems].join('\n'));
    return problems.length === 0;
  },
};

const steps: Step[] = [
  dependencyCruiser,
  scriptStep('secretlint', 'secretlint'),
  scriptStep('prettier', 'format:check'),
  scriptStep('eslint', 'lint'),
  scriptStep('typecheck', 'typecheck'),
  scriptStep('unit tests', 'test'),
  scriptStep('frontend build', 'build:web'),
  scriptStep('playwright', 'e2e'),
];

function logPath(step: Step): string {
  return join(LOG_DIR, `${step.name.replaceAll(' ', '-')}.log`);
}

function runCatching(step: Step, log: string): boolean {
  try {
    return step.run(log);
  } catch (error) {
    appendFileSync(log, `\n${String(error)}\n`);
    return false;
  }
}

function showInCi(step: Step, log: string): void {
  if (!process.env['CI']) return;
  console.log(`::group::${step.name} log`);
  console.log(readFileSync(log, 'utf8'));
  console.log('::endgroup::');
}

function runStep(step: Step): boolean {
  process.stdout.write(`${step.name} ... `);
  const log = logPath(step);
  const start = performance.now();
  const ok = runCatching(step, log);
  const seconds = ((performance.now() - start) / 1000).toFixed(1);
  console.log(ok ? `ok (${seconds}s)` : `FAILED (${seconds}s) → ${log}`);
  if (!ok) showInCi(step, log);
  return ok;
}

function main(): void {
  rmSync(LOG_DIR, { recursive: true, force: true });
  mkdirSync(LOG_DIR);
  let failed = false;
  for (const step of steps) {
    if (failed) console.log(`${step.name} ... skipped`);
    else failed = !runStep(step);
  }
  console.log(failed ? 'GATE FAILED' : 'GATE PASSED');
  if (failed) process.exitCode = 1;
}

main();
