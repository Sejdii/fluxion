import { expect, test } from 'vitest';
import { checkDepcruiseOutput, type Rule, type Violation } from '#scripts/depcruise-report.ts';

function report(totalCruised: number, ...violations: Violation[]): string {
  return reportWithRules([], totalCruised, ...violations);
}

function reportWithRules(forbidden: Rule[], totalCruised: number, ...violations: Violation[]): string {
  return JSON.stringify({ summary: { totalCruised, violations, ruleSetUsed: { forbidden } } });
}

test('shouldFindNoProblemsInACleanReport', () => {
  const problems = checkDepcruiseOutput(report(12));

  expect(problems).toEqual([]);
});

test('shouldNameTheRuleAndBothModulesOfEveryViolation', () => {
  const output = report(
    12,
    { rule: { name: 'no-cycles' }, from: 'a.ts', to: 'b.ts' },
    { rule: { name: 'core-no-node-builtins' }, from: 'c.ts', to: 'fs' },
  );

  const problems = checkDepcruiseOutput(output);

  expect(problems).toEqual(['no-cycles: a.ts -> b.ts', 'core-no-node-builtins: c.ts -> fs']);
});

test('shouldDropTheNoiseAroundAReadableReport', () => {
  const output = report(12, { rule: { name: 'no-cycles' }, from: 'a.ts', to: 'b.ts' });

  const lines = checkDepcruiseOutput(`warning: noise\n${output}\ndone`);

  expect(lines).toEqual(['no-cycles: a.ts -> b.ts']);
});

test('shouldPrintOnlyItsProblemWhenZeroModulesWereCruised', () => {
  const lines = checkDepcruiseOutput(report(0));

  expect(lines).toEqual(['dependency-cruiser cruised zero modules']);
});

test.each([
  ['there is no JSON', 'command not found', 'dependency-cruiser produced no JSON report'],
  ['the JSON is malformed', '{ "summary": oops }', 'dependency-cruiser produced a JSON report that cannot be parsed'],
  ['the JSON is truncated', report(12).slice(0, 20), 'dependency-cruiser produced a JSON report that cannot be parsed'],
  ['the JSON has no summary', '{ "modules": [] }', 'dependency-cruiser produced a JSON report with no summary'],
  ['the summary has no violations', '{ "summary": {} }', 'dependency-cruiser produced a JSON report with no summary'],
  [
    'the TypeScript transpiler is missing',
    `missing-tsc-transpiler\n${report(12)}`,
    'dependency-cruiser reported missing-tsc-transpiler',
  ],
])('shouldPrintTheRawOutputAndTheProblemWhen %s', (_, raw, problem) => {
  const lines = checkDepcruiseOutput(raw);

  expect(lines).toEqual([raw, problem]);
});

test('shouldListViolationsOfTheSameRuleTogetherWithItsCommentOnceUnderThem', () => {
  const output = reportWithRules(
    [{ name: 'tests-never-compose', comment: 'Move it to the module tests.' }, { name: 'no-cycles' }],
    12,
    { rule: { name: 'tests-never-compose' }, from: 'a.ts', to: 'b.ts' },
    { rule: { name: 'no-cycles' }, from: 'c.ts', to: 'd.ts' },
    { rule: { name: 'tests-never-compose' }, from: 'e.ts', to: 'f.ts' },
  );

  const lines = checkDepcruiseOutput(output);

  expect(lines).toEqual([
    'tests-never-compose: a.ts -> b.ts',
    'tests-never-compose: e.ts -> f.ts',
    '  Move it to the module tests.',
    'no-cycles: c.ts -> d.ts',
  ]);
});

test('shouldShowTheWholeLoopOfACycle', () => {
  const output = report(12, {
    rule: { name: 'no-cycles' },
    from: 'a.ts',
    to: 'b.ts',
    cycle: [{ name: 'b.ts' }, { name: 'c.ts' }, { name: 'a.ts' }],
  });

  const lines = checkDepcruiseOutput(output);

  expect(lines).toEqual(['no-cycles: a.ts -> b.ts -> c.ts -> a.ts']);
});
