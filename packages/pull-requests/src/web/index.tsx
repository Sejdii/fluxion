import type { ProductWeb, WebKit } from '@fluxion/insight/web';
import { agentShareView } from '#src/web/agent-share.tsx';
import { metricPanelsOf, PANELS } from '#src/web/drawers.tsx';
import { PARTIAL_LABEL } from '#src/web/format.ts';
import { createPullRequestsSession } from '#src/web/session.tsx';
import { httpSource, type PullRequestsSource } from '#src/web/source.ts';
import '#src/web/styles.css';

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

export { CalendarHeatmapFigure } from '#src/web/CalendarHeatmap.tsx';
export { DamagedEntriesNotice } from '#src/web/DamagedEntries.tsx';
export { LocalCacheStrip } from '#src/web/LocalCacheStrip.tsx';
export { ReviewTimeMapFigure, Timeline } from '#src/web/ReviewTimeMap.tsx';
export { createPullRequestsSession, type PullRequestsSession } from '#src/web/session.tsx';
export { SharePanelFigure } from '#src/web/SharePanel.tsx';
export { httpSource, type PullRequestsSource } from '#src/web/source.ts';
export type { Moment } from '#src/web/weekly-heatmap.ts';
export { WeeklyHeatmapFigure } from '#src/web/WeeklyHeatmap.tsx';
