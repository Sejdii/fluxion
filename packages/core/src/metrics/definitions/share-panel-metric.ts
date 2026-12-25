import type { PanelMetricDefinition, SharePanelDeclaration } from './types.js';

const PERCENT = 100;
const DECIMALS = 10;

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
    calculate: (pullRequests, _statistic, measurement) => {
      if (pullRequests.length === 0) return null;
      const part = declared.sharePanel.partCount(pullRequests, measurement);
      return Math.round((part / pullRequests.length) * PERCENT * DECIMALS) / DECIMALS;
    },
  };
}
