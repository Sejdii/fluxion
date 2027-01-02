import type { CommitActivity } from '#src/domain/git-history-source.ts';
import { agentCommitDetail, agentCommitShare } from '#src/domain/metrics/agent-commits.ts';
import { LINE_PARTS, linesOf } from '#src/domain/metrics/lines-changed.ts';
import { revertDetail, revertShare } from '#src/domain/metrics/revert-rate.ts';
import type {
  CommitMeasurement,
  CommitMetricDefinition,
  GitMetricDefinition,
  SizeMetricDefinition,
} from '#src/domain/metrics/definitions/types.ts';

const PART = {
  name: 'part',
  help: 'which lines are the headline, changed (added plus deleted), added or deleted (default: changed)',
  allowed: LINE_PARTS,
  selectsVariant: true,
} as const;

const ONLY_AUTHOR = { name: 'onlyAuthor', help: 'count just the commits with an agent as author' } as const;

export const commitMetrics: readonly CommitMetricDefinition[] = [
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
    chart: { title: 'Lines changed', variantSwitch: { label: 'Lines', ownLabel: 'Changed' } },
    repositoryBreakdown: true,
    value: (commits: readonly CommitActivity[]) => linesOf(commits).changed,
    columns: linesOf,
    options: [PART],
    variants: [
      {
        id: 'linesAdded',
        dailyRateId: 'linesAddedPerDay',
        selectedBy: { option: 'part', value: 'added' },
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
        selectedBy: { option: 'part', value: 'deleted' },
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
      position: 2,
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
    repositoryBreakdown: true,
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
      position: 3,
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
      position: 4,
    },
    description:
      'Share of the commits on the default branch that an agent authored or co-authored, in percent; a period with no commits has no value',
    statistics: ['share'],
    unit: 'share',
    view: { kind: 'commitShare', countLabel: 'Agent commits', valueLabel: 'Share' },
    readsAgents: true,
    options: [ONLY_AUTHOR],
    value: (commits: readonly CommitActivity[], { agents }: CommitMeasurement) => agentCommitShare(commits, agents),
    detail: (commits: readonly CommitActivity[], { agents }: CommitMeasurement) => agentCommitDetail(commits, agents),
  },
];

export const sizeMetrics: readonly SizeMetricDefinition[] = [
  {
    id: 'totalLines',
    family: 'git',
    reads: 'lineDeltas',
    presentation: { name: 'Total lines', help: 'in the tracked text files, at the end of each period', position: 1 },
    view: { kind: 'size', changeLabel: 'Net change' },
    repositoryBreakdown: true,
    description:
      'Lines in the tracked text files of the default branch at the end of each period, with the net change from the previous one',
    statistics: ['total'],
    unit: 'lines',
  },
];

export const gitMetrics: readonly GitMetricDefinition[] = [...commitMetrics, ...sizeMetrics];
