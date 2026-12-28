import { shareOf } from '@fluxion/insight';
import type { PullRequestActivity } from '#src/domain/source/pull-request-source.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import type { PanelMetricDefinition, SharePanelDeclaration } from '#src/domain/metrics/definitions/types.ts';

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
