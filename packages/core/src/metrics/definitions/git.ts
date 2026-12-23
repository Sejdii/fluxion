import type { CommitActivity } from '../../source/git-history-source.js';
import { agentCommitDetail, agentCommitShare } from '../agent-commits.js';
import { linesOf } from '../lines-changed.js';
import { revertDetail, revertShare } from '../revert-rate.js';
import type { CommitMeasurement, CommitMetricDefinition } from './types.js';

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
    variants: [
      { id: 'linesAdded', dailyRateId: 'linesAddedPerDay', part: 'added', value: (commits) => linesOf(commits).added },
      {
        id: 'linesDeleted',
        dailyRateId: 'linesDeletedPerDay',
        part: 'deleted',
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
    value: (commits: readonly CommitActivity[]) => commits.length,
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
  {
    id: 'agentCommits',
    family: 'git',
    description:
      'Share of the commits on the default branch that an agent authored or co-authored, in percent; a period with no commits has no value',
    statistics: ['share'],
    unit: 'share',
    readsAgents: true,
    value: (commits: readonly CommitActivity[], { agents }: CommitMeasurement) => agentCommitShare(commits, agents),
    detail: (commits: readonly CommitActivity[], { agents }: CommitMeasurement) => agentCommitDetail(commits, agents),
  },
];
