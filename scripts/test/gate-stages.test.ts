import { expect, test } from 'vitest';
import { runStages, type Stage } from '../gate-stages.js';

function stage(name: string, ...steps: string[]): Stage {
  return { name, steps: steps.map((step) => ({ name: step, run: step })) };
}

function fakeRunner(...failing: string[]) {
  const ran: string[] = [];
  const runStep = async ({ name }: { name: string }) => {
    ran.push(name);
    return !failing.includes(name);
  };
  return { ran, runStep };
}

test('shouldRunEveryStepAndPassWhenAllStepsSucceed', async () => {
  const { ran, runStep } = fakeRunner();

  const result = await runStages([stage('static checks', 'eslint', 'typecheck'), stage('e2e', 'playwright')], runStep);

  expect(ran).toEqual(['eslint', 'typecheck', 'playwright']);
  expect(result).toEqual({ passed: true, failedSteps: [], skippedStages: [] });
});

test('shouldRunTheOtherStepsOfAStageWhenOneFails', async () => {
  const { ran, runStep } = fakeRunner('secretlint');

  await runStages([stage('static checks', 'secretlint', 'eslint', 'typecheck')], runStep);

  expect(ran).toEqual(['secretlint', 'eslint', 'typecheck']);
});

test('shouldReportEveryFailedStepOfAStage', async () => {
  const { runStep } = fakeRunner('secretlint', 'typecheck');

  const result = await runStages([stage('static checks', 'secretlint', 'eslint', 'typecheck')], runStep);

  expect(result).toMatchObject({ passed: false, failedSteps: ['secretlint', 'typecheck'] });
});

test('shouldSkipEveryLaterStageAndNameTheFailedOne', async () => {
  const { ran, runStep } = fakeRunner('eslint');
  const stages = [stage('static checks', 'eslint'), stage('unit tests', 'vitest'), stage('e2e', 'playwright')];

  const result = await runStages(stages, runStep);

  expect(ran).toEqual(['eslint']);
  expect(result.skippedStages).toEqual([
    { stage: 'unit tests', failedStage: 'static checks' },
    { stage: 'e2e', failedStage: 'static checks' },
  ]);
});

function passesOnlyOnceAllStarted(steps: number) {
  let waiting = steps;
  let release: (ok: boolean) => void;
  const allStarted = new Promise<boolean>((resolve) => (release = resolve));
  return () => {
    if (--waiting === 0) release(true);
    return allStarted;
  };
}

test('shouldRunTheStepsOfAStageInParallel', async () => {
  const result = await runStages([stage('static checks', 'eslint', 'typecheck')], passesOnlyOnceAllStarted(2));

  expect(result.passed).toBe(true);
}, 1000);
