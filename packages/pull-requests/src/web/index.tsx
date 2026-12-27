import type { ProductWeb, WebKit } from '@fluxion/insight/web';
import { agentShareView } from './agent-share.js';
import { metricPanelsOf, PANELS } from './drawers.js';
import { PARTIAL_LABEL } from './format.js';
import { createPullRequestsSession } from './session.js';
import { httpSource, type PullRequestsSource } from './source.js';
import './styles.css';

export function createPullRequestsWeb(kit: WebKit, source: PullRequestsSource = httpSource(kit)): ProductWeb {
  return {
    groupId: 'pr',
    countHeader: 'n',
    countStat: 'Merged PRs (n)',
    partialLabel: PARTIAL_LABEL,
    unitWording: { lines: { countHeader: 'Commits', partialLabel: 'partial period' } },
    includeAgentsLabel: 'Count agents as human reviewers',
    panels: PANELS,
    metricPanels: metricPanelsOf(kit),
    views: { agentShare: agentShareView(kit) },
    session: (host) => createPullRequestsSession(kit, source, host),
  };
}

export { CalendarHeatmapFigure } from './CalendarHeatmap.js';
export { DamagedEntriesNotice } from './DamagedEntries.js';
export { LocalCacheStrip } from './LocalCacheStrip.js';
export { ReviewTimeMapFigure, Timeline } from './ReviewTimeMap.js';
export { createPullRequestsSession, type PullRequestsSession } from './session.js';
export { SharePanelFigure } from './SharePanel.js';
export { httpSource, type PullRequestsSource } from './source.js';
export type { Moment } from './weekly-heatmap.js';
export { WeeklyHeatmapFigure } from './WeeklyHeatmap.js';
