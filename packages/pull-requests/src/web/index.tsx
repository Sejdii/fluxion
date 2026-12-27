import type { ProductWeb, WebKit } from '@fluxion/insight/web';
import { agentShareView } from './agent-share.tsx';
import { metricPanelsOf, PANELS } from './drawers.tsx';
import { PARTIAL_LABEL } from './format.ts';
import { createPullRequestsSession } from './session.tsx';
import { httpSource, type PullRequestsSource } from './source.ts';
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

export { CalendarHeatmapFigure } from './CalendarHeatmap.tsx';
export { DamagedEntriesNotice } from './DamagedEntries.tsx';
export { LocalCacheStrip } from './LocalCacheStrip.tsx';
export { ReviewTimeMapFigure, Timeline } from './ReviewTimeMap.tsx';
export { createPullRequestsSession, type PullRequestsSession } from './session.tsx';
export { SharePanelFigure } from './SharePanel.tsx';
export { httpSource, type PullRequestsSource } from './source.ts';
export type { Moment } from './weekly-heatmap.ts';
export { WeeklyHeatmapFigure } from './WeeklyHeatmap.tsx';
