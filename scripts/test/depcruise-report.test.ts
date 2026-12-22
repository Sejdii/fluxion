import { expect, test } from 'vitest';
import { checkDepcruiseOutput, type Violation } from '../depcruise-report.js';

function report(totalCruised: number, ...violations: Violation[]): string {
  return JSON.stringify({ summary: { totalCruised, violations } });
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

test('shouldReadTheReportSurroundedByOtherOutput', () => {
  const problems = checkDepcruiseOutput(`warning: noise\n${report(0)}\ndone`);

  expect(problems).toEqual(['dependency-cruiser cruised zero modules']);
});

test('shouldReportAMissingTypeScriptTranspiler', () => {
  const problems = checkDepcruiseOutput(`missing-tsc-transpiler\n${report(12)}`);

  expect(problems).toEqual(['dependency-cruiser reported missing-tsc-transpiler']);
});

test('shouldReportOutputWithoutAJsonReport', () => {
  const problems = checkDepcruiseOutput('command not found');

  expect(problems).toEqual(['dependency-cruiser produced no JSON report']);
});
