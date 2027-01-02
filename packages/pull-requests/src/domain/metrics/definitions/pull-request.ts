import type { PullRequestActivity } from '#src/domain/source/pull-request-source.ts';
import { agentShare, agentTally } from '#src/domain/metrics/agent-prs.ts';
import type { AgentTally } from '#src/domain/metrics/agent-tally.ts';
import { commentedCount } from '#src/domain/metrics/commented-prs.ts';
import { dayLimitText, mergedWithinDayCount } from '#src/domain/metrics/merged-within-day.ts';
import { NEUTRAL_JUDGEMENT } from '@fluxion/insight';
import { sharePanelMetric } from '#src/domain/metrics/definitions/share-panel-metric.ts';
import { commentCount, prSize, reviewerCount } from '#src/domain/metrics/discussion.ts';
import { metricOption } from '#src/domain/metrics/metric-option.ts';
import { reviewWaitingHours, totalReviewHours } from '#src/domain/metrics/review-time.ts';
import { summarize } from '@fluxion/insight';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import type { PullRequestMetricDefinition } from '#src/domain/metrics/definitions/types.ts';

function tallyOf(pullRequests: PullRequestActivity[], measurement: Measurement): AgentTally {
  return agentTally(pullRequests, measurement.agents);
}

function totalHours(pullRequest: PullRequestActivity, { calendar }: Measurement): number {
  return totalReviewHours(pullRequest, calendar);
}

function humanCommentCount(pullRequest: PullRequestActivity, { agents }: Measurement): number {
  return commentCount(pullRequest, agents);
}

const commentedPrs = sharePanelMetric({
  id: 'commentedPrs',
  description: 'Share of merged pull requests with at least one human comment or review, in percent',
  readsAgents: true,
  options: [metricOption('includeAgents')],
  sharePanel: {
    judgement: NEUTRAL_JUDGEMENT,
    wording: () => ({
      title: 'Commented PRs',
      description: 'Share of merged PRs with at least one comment or review from a human reviewer',
      partLabel: 'commented',
      restLabel: 'not commented',
    }),
    partCount: (pullRequests, { agents }) => commentedCount(pullRequests, agents),
  },
});

const mergedWithinDay = sharePanelMetric({
  id: 'mergedWithinDay',
  description: 'Share of merged pull requests merged within one day of being ready for review, in percent',
  inWorkingTime: true,
  leftOutOfExplain: true,
  sharePanel: {
    judgement: { preference: 'higher', words: ['faster', 'slower'] },
    wording: ({ calendar }) => ({
      title: 'Merged within a day',
      description: `Share of merged PRs merged within ${dayLimitText(calendar)} of being ready for review`,
      partLabel: 'within a day',
      restLabel: 'longer',
    }),
    partCount: (pullRequests, { calendar }) => mergedWithinDayCount(pullRequests, calendar),
  },
});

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
    repositoryBreakdown: true,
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
    weekdayBreakdown: reviewWaitingHours,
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
    weekdayBreakdown: totalHours,
    accompanyingPanel: mergedWithinDay,
    options: [metricOption('includeAgents')],
    calculate: (pullRequests, statistic, measurement) =>
      summarize(
        pullRequests.map((pullRequest) => totalHours(pullRequest, measurement)),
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
    reviewTimeBySize: prSize,
    options: [metricOption('includeAgents')],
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
    weekdayBreakdown: humanCommentCount,
    readsAgents: true,
    options: [metricOption('includeAgents')],
    calculate: (pullRequests, statistic, measurement) => {
      const counts = pullRequests.map((pullRequest) => humanCommentCount(pullRequest, measurement));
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
  mergedWithinDay,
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
