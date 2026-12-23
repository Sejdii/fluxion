import type { CommitActivity } from '../../source/git-history-source.js';
import { agentCommitDetail, agentCommitShare } from '../agent-commits.js';
import { ONLY_AUTHOR } from '../agent-prs.js';
import { LINE_PARTS, linesOf } from '../lines-changed.js';
import type { MetricOption } from '../metric-option.js';
import { revertDetail, revertShare } from '../revert-rate.js';
import type { CommitMeasurement, CommitMetricDefinition } from './types.js';

const PART: MetricOption = {
  name: 'part',
  help: 'which lines are the headline, changed (added plus deleted), added or deleted (default: changed)',
  allowed: LINE_PARTS,
  selectsVariant: true,
};

const ONLY_AGENT_AUTHOR: MetricOption = {
  name: ONLY_AUTHOR.name,
  help: 'count just the commits with an agent as author',
};

export const gitMetrics: readonly CommitMetricDefinition[] = [
  {
    id: 'linesChanged',
    family: 'git',
    description:
      'Lines added plus lines deleted by the commits on the default branch, not PR size; total over the period or perDay, the daily rate over its working days, or every calendar day without a work schedule',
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
    options: [ONLY_AGENT_AUTHOR],
    value: (commits: readonly CommitActivity[], { agents }: CommitMeasurement) => agentCommitShare(commits, agents),
    detail: (commits: readonly CommitActivity[], { agents }: CommitMeasurement) => agentCommitDetail(commits, agents),
  },
];
