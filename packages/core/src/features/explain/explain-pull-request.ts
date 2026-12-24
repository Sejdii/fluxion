import { DataError, UsageError } from '../../errors.js';
import { agentRuleOf } from '../../agent-rule.js';
import type { AgentListSetting } from '../../agent-list.js';
import { isAgentPr, isOpenedByAgent, type AgentRule } from '../../metrics/agent-prs.js';
import { commentCount, reviewerLogins } from '../../metrics/discussion.js';
import {
  displayName,
  type FetchedPullRequest,
  type PullRequestActivity,
  type PullRequestSource,
  type RepositoryFinder,
  type RepositoryRef,
} from '../../source/pull-request-source.js';
import { firstResponseOf, readyForReviewAt, type FirstResponse } from '../../metrics/review-time.js';
import { rounded } from '../../metrics/statistics.js';
import { workingHoursBetween, type WorkSchedule } from '../../calendar/work-schedule.js';
import { valuesOfPullRequest, type MetricValue } from '../../metrics/registry.js';

export interface ExplainPorts {
  pullRequests: PullRequestSource;
  repositories: RepositoryFinder;
  agentList?: Pick<AgentListSetting, 'get'>;
}

export interface ExplainRequest {
  number: number;
  workSchedule?: WorkSchedule | undefined;
}

export interface PullRequestFacts {
  readyForReviewAt: string;
  firstResponse: FirstResponse | null;
  firstResponseWorkingHours?: number;
  mergedAt: string | null;
  comments: number;
  reviewers: string[];
  agentPr: boolean | null;
  openedByAgent: boolean;
  agents: string[];
}

export interface Explanation {
  number: number;
  facts: PullRequestFacts;
  values: MetricValue[] | null;
  workSchedule?: WorkSchedule;
}

function isMerged(pullRequest: FetchedPullRequest): pullRequest is PullRequestActivity {
  return pullRequest.mergedAt !== null;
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
  response: FirstResponse | null,
  schedule: WorkSchedule,
): number | undefined {
  return response ? rounded(workingHoursBetween(schedule, readyForReviewAt(pullRequest), response.at)) : undefined;
}

function agentsOn(pullRequest: FetchedPullRequest, rule: AgentRule): string[] {
  const { author } = pullRequest;
  const opener = author && isOpenedByAgent(pullRequest, rule) ? [author.login] : [];
  const committers = (pullRequest.commitAuthors ?? []).filter(rule.isAgent).map(({ login, email }) => login ?? email);
  return [...new Set([...opener, ...committers])];
}

function factsOf(pullRequest: FetchedPullRequest, schedule: WorkSchedule | undefined, rule: AgentRule) {
  const firstResponse = firstResponseOf(pullRequest, rule);
  const responseHours = schedule ? workingHoursToFirstResponse(pullRequest, firstResponse, schedule) : undefined;
  return {
    readyForReviewAt: readyForReviewAt(pullRequest),
    firstResponse,
    ...(responseHours === undefined ? {} : { firstResponseWorkingHours: responseHours }),
    mergedAt: pullRequest.mergedAt,
    comments: commentCount(pullRequest, rule),
    reviewers: reviewerLogins(pullRequest, rule),
    agentPr: isAgentPr(pullRequest, rule),
    openedByAgent: isOpenedByAgent(pullRequest, rule),
    agents: agentsOn(pullRequest, rule),
  };
}

export async function explainPullRequest(ports: ExplainPorts, request: ExplainRequest): Promise<Explanation> {
  const repository = await onlyRepository(ports.repositories);
  const pullRequest = await ports.pullRequests.pullRequest(repository, request.number);
  if (!pullRequest) throw new DataError(`Pull request #${request.number} was not found in ${displayName(repository)}`);
  const schedule = request.workSchedule;
  const agents = await agentRuleOf(ports.agentList);
  return {
    number: pullRequest.number,
    facts: factsOf(pullRequest, schedule, agents),
    values: isMerged(pullRequest) ? valuesOfPullRequest('pr', pullRequest, { schedule, agents }) : null,
    ...(schedule ? { workSchedule: schedule } : {}),
  };
}
