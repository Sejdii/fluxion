import { expect, test } from 'vitest';
import { runStages, type Stage } from '#scripts/gate-stages.ts';

function step(name: string) {
  return { name, run: name };
}

function stage(name: string, ...steps: string[]): Stage {
  return { name, steps: steps.map(step) };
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
  expect(result).toMatchObject({ failedStage: 'static checks', skippedStages: ['unit tests', 'e2e'] });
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

test('shouldFinishPrepareBeforeAnyStepOfTheStageStarts', async () => {
  const events: string[] = [];
  const runStep = async ({ name }: { name: string }) => {
    events.push(`${name} started`);
    await Promise.resolve();
    events.push(`${name} finished`);
    return true;
  };

  await runStages([{ ...stage('e2e', 'playwright'), prepare: step('playwright browser') }], runStep);

  expect(events).toEqual([
    'playwright browser started',
    'playwright browser finished',
    'playwright started',
    'playwright finished',
  ]);
});

test('shouldSkipTheStageAndEveryLaterOneWhenPrepareFails', async () => {
  const { ran, runStep } = fakeRunner('playwright browser');
  const stages = [{ ...stage('e2e', 'playwright'), prepare: step('playwright browser') }, stage('later', 'other')];

  const result = await runStages(stages, runStep);

  expect(ran).toEqual(['playwright browser']);
  expect(result).toEqual({
    passed: false,
    failedSteps: ['playwright browser'],
    failedStage: 'e2e',
    skippedStages: ['later'],
  });
});

test('shouldNotRunPrepareAfterAnEarlierStageFailed', async () => {
  const { ran, runStep } = fakeRunner('eslint');
  const stages = [
    stage('static checks', 'eslint'),
    { ...stage('e2e', 'playwright'), prepare: step('playwright browser') },
  ];

  await runStages(stages, runStep);

  expect(ran).toEqual(['eslint']);
});
