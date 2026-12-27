import { Distribution } from '@fluxion/chart';
import type { MetricPanelDrawer, PanelDrawer, WebKit } from '@fluxion/insight/web';
import { CalendarHeatmapFigure } from './CalendarHeatmap.js';
import { DamagedEntriesNotice } from './DamagedEntries.js';
import { chartDistributionOf } from './distribution.js';
import { MigrationNotice, migrationStatus } from './Migration.js';
import type { MetricKind, PanelOf, ResultKind } from './panel-of-kind.js';
import { ReviewTimeBySizeFigure } from './ReviewTimeBySize.js';
import { ReviewTimeMapFigure } from './ReviewTimeMap.js';
import { SharePanelFigure } from './SharePanel.js';
import type { Moment } from './weekly-heatmap.js';
import { WeeklyHeatmapFigure } from './WeeklyHeatmap.js';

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
