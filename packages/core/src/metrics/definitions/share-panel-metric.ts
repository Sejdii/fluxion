import { percentShare } from '../../insight/percent-share.js';
import type { PanelMetricDefinition, SharePanelDeclaration } from './types.js';

type Declared = Pick<PanelMetricDefinition, 'id' | 'description' | 'readsAgents' | 'options' | 'inWorkingTime'> & {
  sharePanel: SharePanelDeclaration;
  leftOutOfExplain?: true;
};

export function sharePanelMetric(declared: Declared): PanelMetricDefinition {
  return {
    ...declared,
    family: 'pr',
    statistics: ['share'],
    unit: 'share',
    perPullRequest: true,
    panelOnly: true,
    calculate: (pullRequests, _statistic, measurement) =>
      percentShare(declared.sharePanel.partCount(pullRequests, measurement), pullRequests.length),
  };
}
