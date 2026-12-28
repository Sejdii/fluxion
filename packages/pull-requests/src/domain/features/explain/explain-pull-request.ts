import {
  DataError,
  UsageError,
  workingCalendarOf,
  workingHoursBetween,
  type PublicHolidays,
  type WorkingCalendar,
  type WorkSchedule,
} from '@fluxion/insight';
import { agentRuleOf } from '#src/domain/agent-rule.ts';
import type { AgentListSetting } from '@fluxion/people';
import {
  agentPrAnswer,
  isAgentAuthor,
  isOpenedByAgent,
  type AgentPrAnswer,
  type AgentRule,
} from '#src/domain/metrics/agent-prs.ts';
import { commentCount, reviewerLogins } from '#src/domain/metrics/discussion.ts';
import {
  displayName,
  type FetchedPullRequest,
  type NotMergedPullRequest,
  type PullRequestActivity,
  type PullRequestSource,
  type RepositoryFinder,
  type RepositoryRef,
} from '#src/domain/source/pull-request-source.ts';
import { firstResponseOf, readyForReviewAt, type FirstResponse } from '#src/domain/metrics/review-time.ts';
import { rounded } from '@fluxion/insight';
import { valuesOfPullRequest, type MetricValue } from '#src/domain/metrics/registry.ts';

export interface ExplainPorts {
  pullRequests: PullRequestSource;
  repositories: RepositoryFinder;
  agentList?: Pick<AgentListSetting, 'get'>;
  publicHolidays: PublicHolidays;
}

export interface ExplainRequest {
  number: number;
  workSchedule?: WorkSchedule | undefined;
}

type MergeFacts = Pick<PullRequestActivity, 'state' | 'mergedAt'> | Pick<NotMergedPullRequest, 'state'>;

export type PullRequestFacts = MergeFacts & {
  readyForReviewAt: string;
  firstResponse: FirstResponse;
  firstResponseWorkingHours?: number;
  comments: number;
  reviewers: string[];
  agentPr: AgentPrAnswer;
  openedByAgent: boolean;
  agents: string[];
};

export interface Explanation {
  number: number;
  facts: PullRequestFacts;
  values?: MetricValue[];
  workSchedule?: WorkSchedule;
}

function mergeFactsOf(pullRequest: FetchedPullRequest): MergeFacts {
  return pullRequest.state === 'merged'
    ? { state: pullRequest.state, mergedAt: pullRequest.mergedAt }
    : { state: pullRequest.state };
}

async function onlyRepository(finder: RepositoryFinder): Promise<RepositoryRef> {
  const [first, ...others] = await finder.find();
  if (first && others.length === 0) return first;
  const found = [first, ...others].filter((repository) => repository !== undefined);
  throw new UsageError(
    `explain works on exactly one repository, found ${found.length}: ${found.map(displayName).join(', ')}`,
  );
}

function workingHoursToFirstResponse(
  pullRequest: FetchedPullRequest,
  response: FirstResponse,
  calendar: WorkingCalendar,
): number | undefined {
  if (response.kind === 'none') return undefined;
  return rounded(workingHoursBetween(calendar, readyForReviewAt(pullRequest), response.at));
}

function agentsOn(pullRequest: FetchedPullRequest, rule: AgentRule): string[] {
  const { author } = pullRequest;
  const opener = isOpenedByAgent(pullRequest, rule) ? [author.name] : [];
  const committers = (pullRequest.commitAuthors ?? [])
    .filter((commit) => isAgentAuthor(commit, rule))
    .map(({ login, email }) => login ?? email);
  return [...new Set([...opener, ...committers])];
}

function factsOf(pullRequest: FetchedPullRequest, calendar: WorkingCalendar, rule: AgentRule): PullRequestFacts {
  const firstResponse = firstResponseOf(pullRequest, rule);
  const responseHours = calendar.schedule
    ? workingHoursToFirstResponse(pullRequest, firstResponse, calendar)
    : undefined;
  return {
    readyForReviewAt: readyForReviewAt(pullRequest),
    firstResponse,
    ...(responseHours === undefined ? {} : { firstResponseWorkingHours: responseHours }),
    ...mergeFactsOf(pullRequest),
    comments: commentCount(pullRequest, rule),
    reviewers: reviewerLogins(pullRequest, rule),
    agentPr: agentPrAnswer(pullRequest, rule),
    openedByAgent: isOpenedByAgent(pullRequest, rule),
    agents: agentsOn(pullRequest, rule),
  };
}

export async function explainPullRequest(ports: ExplainPorts, request: ExplainRequest): Promise<Explanation> {
  const schedule = request.workSchedule;
  const calendar = workingCalendarOf(schedule, ports.publicHolidays);
  const repository = await onlyRepository(ports.repositories);
  const pullRequest = await ports.pullRequests.pullRequest(repository, request.number);
  if (!pullRequest) throw new DataError(`Pull request #${request.number} was not found in ${displayName(repository)}`);
  const agents = await agentRuleOf(ports.agentList);
  return {
    number: pullRequest.number,
    facts: factsOf(pullRequest, calendar, agents),
    ...(pullRequest.state === 'merged' ? { values: valuesOfPullRequest('pr', pullRequest, { calendar, agents }) } : {}),
    ...(schedule ? { workSchedule: schedule } : {}),
  };
}
