import type { CommitActivity } from '../../source/git-history-source.js';
import { LINE_PARTS, linesOf } from '../lines-changed.js';
import type { MetricOption } from '../metric-option.js';
import { revertDetail, revertShare } from '../revert-rate.js';
import type { CommitMetricDefinition } from './types.js';

const PART: MetricOption = {
  name: 'part',
  flag: '--part <part>',
  help: 'which lines are the headline, changed (added plus deleted), added or deleted (default: changed)',
  allowed: LINE_PARTS,
  selectsVariant: true,
};

export const gitMetrics: readonly CommitMetricDefinition[] = [
  {
    id: 'linesChanged',
    family: 'git',
    description:
      'Lines added plus lines deleted by the commits on the default branch, not PR size; total over the period or perDay, the daily rate over its working days, or every calendar day without a work schedule (use --part added|deleted|changed)',
    statistics: ['total', 'perDay'],
    unit: 'lines',
    dailyRate: { id: 'linesChangedPerDay', unit: 'lines/day' },
    value: (commits: readonly CommitActivity[]) => linesOf(commits).changed,
    columns: linesOf,
    options: [PART],
    variants: [
      {
        id: 'linesAdded',
        dailyRateId: 'linesAddedPerDay',
        selectedBy: { option: PART.name, value: 'added' },
        value: (commits) => linesOf(commits).added,
      },
      {
        id: 'linesDeleted',
        dailyRateId: 'linesDeletedPerDay',
        selectedBy: { option: PART.name, value: 'deleted' },
        value: (commits) => linesOf(commits).deleted,
      },
    ],
  },
  {
    id: 'commits',
    family: 'git',
    description:
      'Commits on the default branch, merge commits left out; total over the period or perDay, the daily rate over its working days, or every calendar day without a work schedule',
    statistics: ['total', 'perDay'],
    unit: 'commits',
    queryOmitsUnit: true,
    dailyRate: { id: 'commitsPerDay', unit: 'commits/day' },
    value: (commits) => commits.length,
  },
  {
    id: 'revertRate',
    family: 'git',
    description:
      'Share of the commits on the default branch that are revert commits, in percent; a period with no commits has no value',
    statistics: ['share'],
    unit: 'share',
    value: revertShare,
    detail: revertDetail,
  },
];
