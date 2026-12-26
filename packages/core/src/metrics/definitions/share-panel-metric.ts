import { shareOf } from '../../insight/share-panel.js';
import type { PullRequestActivity } from '../../source/pull-request-source.js';
import type { Measurement } from '../measurement.js';
import type { PanelMetricDefinition, SharePanelDeclaration } from './types.js';

type Declared = Pick<PanelMetricDefinition, 'id' | 'description' | 'readsAgents' | 'options' | 'inWorkingTime'> & {
  sharePanel: SharePanelDeclaration;
  leftOutOfExplain?: true;
};

export function shareCountOf(
  { partCount }: SharePanelDeclaration,
  pullRequests: PullRequestActivity[],
  measurement: Measurement,
): { n: number; part: number } {
  return { n: pullRequests.length, part: partCount(pullRequests, measurement) };
}

export function sharePanelMetric(declared: Declared): PanelMetricDefinition {
  return {
    ...declared,
    family: 'pr',
    statistics: ['share'],
    unit: 'share',
    perPullRequest: true,
    panelOnly: true,
    calculate: (pullRequests, _statistic, measurement) =>
      shareOf(shareCountOf(declared.sharePanel, pullRequests, measurement)),
  };
}
