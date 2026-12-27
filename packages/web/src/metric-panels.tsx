import { Distribution } from '@fluxion/chart';
import type { GroupMetric as DashboardMetric, GroupResult, Panel } from '@fluxion/insight';
import { Fragment, type ReactNode } from 'react';
import { CalendarHeatmapFigure } from './CalendarHeatmap.tsx';
import { chartDistributionOf } from './distribution.ts';
import type { MetricKind, PanelOf } from './panel-of-kind.ts';
import { ReviewTimeBySizeFigure } from './ReviewTimeBySize.tsx';
import { ReviewTimeMapFigure } from './ReviewTimeMap.tsx';
import { SharePanelFigure } from './SharePanel.tsx';
import type { Moment } from './weekly-heatmap.ts';
import { WeeklyHeatmapFigure } from './WeeklyHeatmap.tsx';
import type { WorkingDay } from './working-day.ts';

export interface BodyContext {
  metric: DashboardMetric;
  period: GroupResult['period'];
  selectedPeriod: string | null;
  day: WorkingDay;
}

export interface FooterContext {
  moment: Moment;
  onMoment(moment: Moment): void;
}

interface MetricDrawer<P extends Panel> {
  selectsPeriod?: true;
  body?(panel: P, context: BodyContext): ReactNode;
  footer?(panel: P, context: FooterContext): ReactNode;
}

const DRAWERS: { [K in MetricKind]: MetricDrawer<PanelOf<K>> } = {
  distribution: {
    body: (panel, { metric, day }) => <Distribution {...chartDistributionOf(metric, panel, day)} />,
  },
  share: {
    body: ({ share }, { metric, period, day }) => (
      <SharePanelFigure key={metric.id} panel={share} period={period} day={day} />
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
    footer: ({ heatmap }, { moment, onMoment }) => (
      <WeeklyHeatmapFigure heatmap={heatmap} moment={moment} onMoment={onMoment} />
    ),
  },
  'calendar-heatmap': {
    footer: ({ heatmap }) => <CalendarHeatmapFigure heatmap={heatmap} />,
  },
  'agent-tally': {},
};

function drawerOf(panel: Panel): MetricDrawer<Panel> {
  return Object.hasOwn(DRAWERS, panel.kind) ? (DRAWERS[panel.kind as MetricKind] as MetricDrawer<Panel>) : {};
}

function drawn({ panels = [] }: DashboardMetric, draw: (drawer: MetricDrawer<Panel>, panel: Panel) => ReactNode) {
  return panels.map((panel) => <Fragment key={panel.kind}>{draw(drawerOf(panel), panel)}</Fragment>);
}

export function selectsPeriod({ panels = [] }: DashboardMetric): boolean {
  return panels.some((panel) => drawerOf(panel).selectsPeriod);
}

export function MetricPanelBodies(context: BodyContext) {
  return <>{drawn(context.metric, (drawer, panel) => drawer.body?.(panel, context))}</>;
}

export function MetricPanelFooters({ metric, ...context }: FooterContext & { metric: DashboardMetric }) {
  return <>{drawn(metric, (drawer, panel) => drawer.footer?.(panel, context))}</>;
}
