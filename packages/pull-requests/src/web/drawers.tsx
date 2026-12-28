import { Distribution } from '@fluxion/chart';
import type { MetricPanelDrawer, PanelDrawer, WebKit } from '@fluxion/insight/web';
import { CalendarHeatmapFigure } from '#src/web/CalendarHeatmap.tsx';
import { DamagedEntriesNotice } from '#src/web/DamagedEntries.tsx';
import { chartDistributionOf } from '#src/web/distribution.ts';
import { MigrationNotice, migrationStatus } from '#src/web/Migration.tsx';
import type { MetricKind, PanelOf, ResultKind } from '#src/web/panel-of-kind.ts';
import { ReviewTimeBySizeFigure } from '#src/web/ReviewTimeBySize.tsx';
import { ReviewTimeMapFigure } from '#src/web/ReviewTimeMap.tsx';
import { SharePanelFigure } from '#src/web/SharePanel.tsx';
import type { Moment } from '#src/web/weekly-heatmap.ts';
import { WeeklyHeatmapFigure } from '#src/web/WeeklyHeatmap.tsx';

export const PANELS: { [K in Exclude<ResultKind, 'local-cache'>]: PanelDrawer<PanelOf<K>> } = {
  'damaged-entries': { body: ({ damaged }) => <DamagedEntriesNotice damaged={damaged} /> },
  migration: {
    chip: ({ migration }) => {
      const applied = migrationStatus(migration);
      return applied ? <span className="chip">{applied}</span> : null;
    },
    body: ({ migration }) => <MigrationNotice migration={migration} />,
  },
};

export function metricPanelsOf(kit: WebKit): { [K in MetricKind]: MetricPanelDrawer<PanelOf<K>> } {
  return {
    distribution: {
      body: (panel, { metric, day }) => <Distribution {...chartDistributionOf(metric, panel, day)} />,
    },
    share: {
      body: ({ share }, { metric, period, day }) => (
        <SharePanelFigure key={metric.id} panel={share} period={period} day={day} kit={kit} />
      ),
    },
    'review-time-map': {
      selectsPeriod: true,
      body: ({ map }, { selectedPeriod, day }) => <ReviewTimeMapFigure map={map} period={selectedPeriod} day={day} />,
    },
    'review-time-by-size': {
      body: ({ bySize }, { day }) => <ReviewTimeBySizeFigure bySize={bySize} day={day} />,
    },
    'weekly-heatmap': {
      footer: ({ heatmap }, { choice, onChoose }) => (
        <WeeklyHeatmapFigure heatmap={heatmap} moment={(choice ?? 'merged') as Moment} onMoment={onChoose} />
      ),
    },
    'calendar-heatmap': {
      footer: ({ heatmap }) => <CalendarHeatmapFigure heatmap={heatmap} />,
    },
    'agent-tally': {},
  };
}
