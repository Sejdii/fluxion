import type { PullRequestActivity } from '../../source/pull-request-source.js';
import { agentShare, agentTally, type AgentTally } from '../agent-prs.js';
import { commentedShare } from '../commented-prs.js';
import { commentCount, prSize, reviewerCount } from '../discussion.js';
import { metricOption } from '../metric-option.js';
import { reviewWaitingHours, totalReviewHours } from '../review-time.js';
import { summarize } from '../statistics.js';
import type { Measurement } from '../measurement.js';
import type { PanelMetricDefinition, PullRequestMetricDefinition } from './types.js';

function tallyOf(pullRequests: PullRequestActivity[], measurement: Measurement): AgentTally {
  return agentTally(pullRequests, measurement.agents);
}

const commentedPrs: PanelMetricDefinition = {
  id: 'commentedPrs',
  family: 'pr',
  description: 'Share of merged pull requests with at least one human comment or review, in percent',
  statistics: ['share'],
  unit: 'share',
  perPullRequest: true,
  panelOnly: true,
  panelKind: 'commentedShare',
  readsAgents: true,
  options: [metricOption('includeAgents')],
  calculate: (pullRequests, _statistic, measurement) => commentedShare(pullRequests, measurement.agents),
};

export const pullRequestMetrics: readonly PullRequestMetricDefinition[] = [
  {
    id: 'prsMerged',
    family: 'pr',
    presentation: { name: 'PRs merged', help: 'merged in the range', preference: 'higher', position: 2 },
    description: 'Pull requests merged per period',
    statistics: ['total'],
    perPullRequest: false,
    weeklyHeatmap: true,
    calendarHeatmap: true,
    calculate: (pullRequests) => pullRequests.length,
  },
  {
    id: 'reviewWaitingTime',
    family: 'pr',
    presentation: {
      name: 'Review waiting time',
      help: 'median, ready for review → first response',
      preference: 'lower',
      words: ['slower', 'faster'],
      position: 0,
    },
    description: 'Hours from ready for review to first response',
    statistics: ['median', 'p90'],
    unit: 'hours',
    inWorkingTime: true,
    perPullRequest: true,
    distribution: reviewWaitingHours,
    readsAgents: true,
    options: [metricOption('includeAgents')],
    calculate: (pullRequests, statistic, measurement) =>
      summarize(
        pullRequests.map((pullRequest) => reviewWaitingHours(pullRequest, measurement)),
        statistic,
      ),
  },
  {
    id: 'totalReviewTime',
    family: 'pr',
    presentation: {
      name: 'Total review time',
      help: 'median, ready for review → merge',
      preference: 'lower',
      words: ['slower', 'faster'],
      position: 1,
    },
    description: 'Hours from ready for review to merge',
    statistics: ['median', 'p90'],
    unit: 'hours',
    inWorkingTime: true,
    perPullRequest: true,
    reviewTimeMap: true,
    options: [metricOption('includeAgents')],
    calculate: (pullRequests, statistic, measurement) =>
      summarize(
        pullRequests.map((pullRequest) => totalReviewHours(pullRequest, measurement.schedule)),
        statistic,
      ),
  },
  {
    id: 'prSize',
    family: 'pr',
    presentation: { name: 'PR size', help: 'median lines changed', words: ['larger', 'smaller'], position: 3 },
    description: 'Lines added plus lines deleted',
    statistics: ['median', 'p90'],
    unit: 'lines',
    perPullRequest: true,
    calculate: (pullRequests, statistic) => summarize(pullRequests.map(prSize), statistic),
  },
  {
    id: 'comments',
    family: 'pr',
    presentation: { name: 'Comments', help: 'median per merged PR', position: 4 },
    description: 'Human comments per pull request; total is the sum over the period',
    statistics: ['median', 'p90', 'total'],
    perPullRequest: true,
    accompanyingPanel: commentedPrs,
    readsAgents: true,
    options: [metricOption('includeAgents')],
    calculate: (pullRequests, statistic, { agents }) => {
      const counts = pullRequests.map((pullRequest) => commentCount(pullRequest, agents));
      return statistic === 'total' ? counts.reduce((sum, count) => sum + count, 0) : summarize(counts, statistic);
    },
  },
  {
    id: 'reviewers',
    family: 'pr',
    presentation: { name: 'Reviewers', help: 'median per merged PR', position: 5 },
    description: 'Distinct human reviewers per pull request',
    statistics: ['median', 'p90'],
    perPullRequest: true,
    readsAgents: true,
    options: [metricOption('includeAgents')],
    calculate: (pullRequests, statistic, { agents }) =>
      summarize(
        pullRequests.map((pullRequest) => reviewerCount(pullRequest, agents)),
        statistic,
      ),
  },
  commentedPrs,
  {
    id: 'agentPrs',
    family: 'pr',
    presentation: {
      name: 'Agent PR share',
      help: 'share of merged PRs an agent opened or has a commit in, as author or co-author',
      onlyAuthorHelp: 'share of merged PRs that an agent account opened',
      words: ['higher', 'lower'],
      position: 6,
    },
    description: 'Share of merged pull requests an agent opened or has a commit in, in percent',
    statistics: ['share'],
    unit: 'share',
    perPullRequest: true,
    view: { kind: 'agentShare' },
    tally: tallyOf,
    readsAgents: true,
    options: [metricOption('onlyAuthor')],
    calculate: (pullRequests, _statistic, measurement) => agentShare(tallyOf(pullRequests, measurement)),
  },
];
