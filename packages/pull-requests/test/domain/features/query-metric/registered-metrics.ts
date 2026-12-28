export const REGISTERED_METRICS = [
  { family: 'pr', id: 'prsMerged', description: 'Pull requests merged per period', statistics: ['total'] },
  {
    family: 'pr',
    id: 'reviewWaitingTime',
    description: 'Hours from ready for review to first response',
    statistics: ['median', 'p90', 'distribution', 'weekdays'],
  },
  {
    family: 'pr',
    id: 'totalReviewTime',
    description: 'Hours from ready for review to merge',
    statistics: ['median', 'p90', 'weekdays'],
  },
  {
    family: 'pr',
    id: 'prSize',
    description: 'Lines added plus lines deleted',
    statistics: ['median', 'p90', 'reviewTime'],
  },
  {
    family: 'pr',
    id: 'comments',
    description: 'Human comments per pull request; total is the sum over the period',
    statistics: ['median', 'p90', 'total', 'weekdays'],
  },
  {
    family: 'pr',
    id: 'reviewers',
    description: 'Distinct human reviewers per pull request',
    statistics: ['median', 'p90'],
  },
  {
    family: 'pr',
    id: 'commentedPrs',
    description: 'Share of merged pull requests with at least one human comment or review, in percent',
    statistics: ['share'],
  },
  {
    family: 'pr',
    id: 'mergedWithinDay',
    description: 'Share of merged pull requests merged within one day of being ready for review, in percent',
    statistics: ['share'],
  },
  {
    family: 'pr',
    id: 'agentPrs',
    description: 'Share of merged pull requests an agent opened or has a commit in, in percent',
    statistics: ['share'],
  },
];
