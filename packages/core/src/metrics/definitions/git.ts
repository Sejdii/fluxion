import type { CommitActivity } from '../../source/git-history-source.js';
import { linesOf } from '../lines-changed.js';
import { revertDetail, revertShare } from '../revert-rate.js';
import type { CommitMetricDefinition } from './types.js';

export const gitMetrics: readonly CommitMetricDefinition[] = [
  {
    id: 'linesChanged',
    family: 'git',
    description:
      'Lines added plus lines deleted by the commits on the default branch, not PR size; total over the period or perDay, the daily rate over its working days, or every calendar day without a work schedule (use --part added|deleted|changed)',
    statistics: ['total', 'perDay'],
    kind: 'sum',
    unit: 'lines',
    dailyRateUnit: 'lines/day',
    total: (commits: readonly CommitActivity[]) => linesOf(commits).changed,
    columns: linesOf,
    variants: [
      { id: 'linesAdded', part: 'added', total: (commits) => linesOf(commits).added },
      { id: 'linesDeleted', part: 'deleted', total: (commits) => linesOf(commits).deleted },
    ],
  },
  {
    id: 'commits',
    family: 'git',
    description:
      'Commits on the default branch, merge commits left out; total over the period or perDay, the daily rate over its working days, or every calendar day without a work schedule',
    statistics: ['total', 'perDay'],
    kind: 'sum',
    unit: 'commits',
    queryOmitsUnit: true,
    dailyRateUnit: 'commits/day',
    total: (commits) => commits.length,
  },
  {
    id: 'revertRate',
    family: 'git',
    description:
      'Share of the commits on the default branch that are revert commits, in percent; a period with no commits has no value',
    statistics: ['share'],
    kind: 'share',
    unit: 'share',
    share: revertShare,
    detail: revertDetail,
  },
];
