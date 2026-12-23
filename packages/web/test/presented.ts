import type { DashboardMetric, MetricChart, MetricPresentation } from '@fluxion/core';

const LINES: MetricChart = {
  title: 'Lines of code',
  dimensions: [
    { label: 'Lines', options: ['Changed', 'Added', 'Deleted'] },
    { label: 'Statistic', options: ['Total', 'Daily rate'] },
  ],
  ids: ['linesChanged', 'linesChangedPerDay', 'linesAdded', 'linesAddedPerDay', 'linesDeleted', 'linesDeletedPerDay'],
};

const COMMITS: MetricChart = {
  title: 'Commits',
  dimensions: [{ label: 'Statistic', options: ['Total', 'Daily rate'] }],
  ids: ['commits', 'commitsPerDay'],
};

type Facts = Partial<MetricPresentation> & { name: string; position: number };

const SLOWER: Partial<MetricPresentation> = { preference: 'lower', words: ['slower', 'faster'] };

const FACTS: Record<string, Facts> = {
  reviewWaitingTime: {
    name: 'Review waiting time',
    position: 0,
    ...SLOWER,
    help: 'median, ready for review → first response',
  },
  totalReviewTime: { name: 'Total review time', position: 1, ...SLOWER },
  prsMerged: { name: 'PRs merged', position: 2, preference: 'higher' },
  prSize: { name: 'PR size', position: 3, words: ['larger', 'smaller'] },
  comments: { name: 'Comments', position: 4 },
  linesChanged: { name: 'Lines changed', position: 0 },
  linesAdded: { name: 'Lines added', position: 1 },
  linesDeleted: { name: 'Lines deleted', position: 2 },
  commits: { name: 'Commits', position: 3, preference: 'higher' },
  linesChangedPerDay: { name: 'Daily rate of lines changed', position: 4 },
  linesAddedPerDay: { name: 'Daily rate of lines added', position: 5 },
  linesDeletedPerDay: { name: 'Daily rate of lines deleted', position: 6 },
  commitsPerDay: { name: 'Daily rate of commits', position: 7, preference: 'higher' },
  revertRate: { name: 'Revert rate', position: 8, preference: 'lower', words: ['higher', 'lower'] },
};

export function presented(id: string): Pick<DashboardMetric, 'id' | 'presentation' | 'chart'> {
  const facts = FACTS[id] ?? { name: id, position: 0 };
  const chart = [LINES, COMMITS].find(({ ids }) => ids.includes(id));
  const presentation: MetricPresentation = { help: '', preference: 'neutral', words: ['more', 'fewer'], ...facts };
  return { id, presentation, ...(chart ? { chart } : {}) };
}
