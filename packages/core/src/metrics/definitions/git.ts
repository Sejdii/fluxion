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
    presentation: { name: 'Lines changed', help: 'added plus deleted, on the default branch', position: 0 },
    description:
      'Lines added plus lines deleted by the commits on the default branch, not PR size; total over the period or perDay, the daily rate over its working days, or every calendar day without a work schedule',
    statistics: ['total', 'perDay'],
    unit: 'lines',
    dailyRate: {
      id: 'linesChangedPerDay',
      unit: 'lines/day',
      presentation: {
        name: 'Daily rate of lines changed',
        help: 'per day, added plus deleted; working days when a schedule is set',
      },
    },
    chart: { title: 'Lines of code', variantSwitch: { label: 'Lines', ownLabel: 'Changed' } },
    value: (commits: readonly CommitActivity[]) => linesOf(commits).changed,
    columns: linesOf,
    options: [PART],
    variants: [
      {
        id: 'linesAdded',
        dailyRateId: 'linesAddedPerDay',
        selectedBy: { option: PART.name, value: 'added' },
        switchLabel: 'Added',
        presentation: { name: 'Lines added', help: 'added, on the default branch' },
        dailyRatePresentation: {
          name: 'Daily rate of lines added',
          help: 'per day, added; working days when a schedule is set',
        },
        value: (commits) => linesOf(commits).added,
      },
      {
        id: 'linesDeleted',
        dailyRateId: 'linesDeletedPerDay',
        selectedBy: { option: PART.name, value: 'deleted' },
        switchLabel: 'Deleted',
        presentation: { name: 'Lines deleted', help: 'deleted, on the default branch' },
        dailyRatePresentation: {
          name: 'Daily rate of lines deleted',
          help: 'per day, deleted; working days when a schedule is set',
        },
        value: (commits) => linesOf(commits).deleted,
      },
    ],
  },
  {
    id: 'commits',
    family: 'git',
    presentation: {
      name: 'Commits',
      help: 'on the default branch, merge commits left out',
      preference: 'higher',
      position: 1,
    },
    description:
      'Commits on the default branch, merge commits left out; total over the period or perDay, the daily rate over its working days, or every calendar day without a work schedule',
    statistics: ['total', 'perDay'],
    unit: 'commits',
    queryOmitsUnit: true,
    dailyRate: {
      id: 'commitsPerDay',
      unit: 'commits/day',
      presentation: {
        name: 'Daily rate of commits',
        help: 'per day, merge commits left out; working days when a schedule is set',
        preference: 'higher',
      },
    },
    chart: { title: 'Commits' },
    value: (commits: readonly CommitActivity[]) => commits.length,
  },
  {
    id: 'revertRate',
    family: 'git',
    presentation: {
      name: 'Revert rate',
      help: 'share of commits that are reverts, merge commits left out',
      preference: 'lower',
      words: ['higher', 'lower'],
      position: 2,
    },
    description:
      'Share of the commits on the default branch that are revert commits, in percent; a period with no commits has no value',
    statistics: ['share'],
    unit: 'share',
    view: { kind: 'commitShare', countLabel: 'Revert commits', valueLabel: 'Rate' },
    value: revertShare,
    detail: revertDetail,
  },
  {
    id: 'agentCommits',
    family: 'git',
    presentation: {
      name: 'Agent commit share',
      help: 'share of commits an agent authored or co-authored, merge commits left out',
      onlyAuthorHelp: 'share of commits with an agent as author, merge commits left out',
      words: ['higher', 'lower'],
      position: 3,
    },
    description:
      'Share of the commits on the default branch that an agent authored or co-authored, in percent; a period with no commits has no value',
    statistics: ['share'],
    unit: 'share',
    view: { kind: 'commitShare', countLabel: 'Agent commits', valueLabel: 'Share' },
    readsAgents: true,
    options: [ONLY_AGENT_AUTHOR],
    value: (commits: readonly CommitActivity[], { agents }: CommitMeasurement) => agentCommitShare(commits, agents),
    detail: (commits: readonly CommitActivity[], { agents }: CommitMeasurement) => agentCommitDetail(commits, agents),
  },
];
