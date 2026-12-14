import type { MetricInfo } from './metric-info.js';

export const COMMITS_UNIT = 'commits';

export const commits: MetricInfo = {
  id: 'commits',
  family: 'git',
  description:
    'Commits on the default branch, merge commits left out; total over the period or perDay, the daily rate over its working days, or every calendar day without a work schedule',
  statistics: ['total', 'perDay'],
  unit: COMMITS_UNIT,
};

export const COMMITS_DAILY_RATE_UNIT = 'commits/day';
