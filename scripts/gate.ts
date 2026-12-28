import { spawn } from 'node:child_process';
import { appendFileSync, closeSync, mkdirSync, openSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { runStages, type Stage, type Step } from '#scripts/gate-stages.ts';

const LOG_DIR = '.gate-logs';

function logPath(step: Step): string {
  return join(LOG_DIR, `${step.name.replaceAll(' ', '-')}.log`);
}

function spawnToLog(command: string, log: string): Promise<boolean> {
  const fd = openSync(log, 'w');
  const child = spawn(command, { shell: true, stdio: ['ignore', fd, fd] });
  closeSync(fd);
  return new Promise((resolve) => {
    child.on('error', (error) => {
      appendFileSync(log, `\n${String(error)}\n`);
      resolve(false);
    });
    child.on('close', (status) => resolve(status === 0));
  });
}

function showInCi(step: Step, log: string): void {
  if (!process.env['CI']) return;
  console.log(`::group::${step.name} log`);
  console.log(readFileSync(log, 'utf8'));
  console.log('::endgroup::');
}

async function runLoggedStep(step: Step): Promise<boolean> {
  const log = logPath(step);
  const start = performance.now();
  const ok = await spawnToLog(step.run, log);
  const seconds = ((performance.now() - start) / 1000).toFixed(1);
  console.log(`${step.name} ... ${ok ? `ok (${seconds}s)` : `FAILED (${seconds}s) → ${log}`}`);
  if (!ok) showInCi(step, log);
  return ok;
}

async function runStep(step: Step): Promise<boolean> {
  try {
    return await runLoggedStep(step);
  } catch (error) {
    console.log(`${step.name} ... FAILED: ${String(error)}`);
    return false;
  }
}

async function main(): Promise<void> {
  const { stages } = parse(readFileSync('gate.yml', 'utf8')) as { stages: Stage[] };
  rmSync(LOG_DIR, { recursive: true, force: true });
  mkdirSync(LOG_DIR);
  const { passed, failedSteps, failedStage, skippedStages } = await runStages(stages, runStep);
  for (const stage of skippedStages) console.log(`${stage} ... skipped (${failedStage} failed)`);
  console.log(passed ? 'GATE PASSED' : `GATE FAILED: ${failedSteps.join(', ')}`);
  if (!passed) process.exitCode = 1;
}

await main();
