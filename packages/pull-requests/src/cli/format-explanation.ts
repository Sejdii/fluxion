import {
  isInWorkingTime,
  type Explanation,
  type FirstResponse,
  type MetricValue,
  type PullRequestFacts,
} from '#src/domain/index.ts';
import { scheduleLine } from '@fluxion/insight/cli';
import type { WorkSchedule } from '@fluxion/insight';

const NOT_MERGED = 'not merged';
const NOT_MERGED_NO_VALUES = `${NOT_MERGED}, no values`;

function firstResponseText(response: FirstResponse): string {
  switch (response.kind) {
    case 'human':
      return `${response.at} by ${response.by}`;
    case 'merge':
      return `${response.at} (the merge)`;
    case 'none':
      return 'none yet';
  }
}

function reviewersText(reviewers: string[]): string {
  return reviewers.length === 0 ? '0' : `${reviewers.length} (${reviewers.join(', ')})`;
}

function agentPrText({ agentPr, openedByAgent, agents }: PullRequestFacts): string {
  if (agentPr === 'unknown') return 'unknown, its commit authors are not known';
  if (agentPr === 'not-agent') return 'no';
  return `yes${openedByAgent ? ', opened by an agent' : ''} (${agents.join(', ')})`;
}

function aligned(rows: [string, string][]): string[] {
  const width = Math.max(...rows.map(([label]) => label.length));
  return rows.map(([label, value]) => `  ${label.padEnd(width)}  ${value}`);
}

function timeLabel(schedule: WorkSchedule | undefined): string {
  return schedule?.outsideHours ? '(outside hours)' : '(working time)';
}

const UNCALCULATED_VALUE = 'null';

function valueText(entry: MetricValue, schedule: WorkSchedule | undefined): string {
  const value = entry.value ?? UNCALCULATED_VALUE;
  if (!entry.unit) return String(value);
  const label = schedule && isInWorkingTime('pr', entry.metric) ? ` ${timeLabel(schedule)}` : '';
  return `${value} ${entry.unit}${label}`;
}

function valueLines(explanation: Explanation): string[] {
  if (!explanation.values) return [NOT_MERGED_NO_VALUES];
  const rows = explanation.values.map((entry): [string, string] => [
    entry.metric,
    valueText(entry, explanation.workSchedule),
  ]);
  return ['values', ...aligned(rows)];
}

export function formatExplanation(explanation: Explanation): string {
  const { facts } = explanation;
  const merge =
    facts.state === 'merged' ? { status: 'merged', at: facts.mergedAt } : { status: NOT_MERGED, at: NOT_MERGED };
  const factRows: [string, string][] = [
    ['ready for review', facts.readyForReviewAt],
    ['first response', firstResponseText(facts.firstResponse)],
    ...(facts.firstResponseWorkingHours === undefined
      ? []
      : [
          ['first response after', `${facts.firstResponseWorkingHours} h ${timeLabel(explanation.workSchedule)}`] as [
            string,
            string,
          ],
        ]),
    ['merged', merge.at],
    ['comments counted', String(facts.comments)],
    ['reviewers counted', reviewersText(facts.reviewers)],
    ['agent PR', agentPrText(facts)],
  ];
  const heading = `pull request #${explanation.number} (${merge.status})`;
  const schedule = explanation.workSchedule ? [scheduleLine(explanation.workSchedule)] : [];
  return [heading, '', ...schedule, 'facts', ...aligned(factRows), '', ...valueLines(explanation), ''].join('\n');
}

export function formatExplanationJson(explanation: Explanation): string {
  return `${JSON.stringify(explanation, null, 2)}\n`;
}
