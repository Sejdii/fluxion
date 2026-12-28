import type { GroupMetric as DashboardMetric, Panel } from '@fluxion/insight';
import type { FooterContext, MetricBodyContext, MetricPanelDrawer, ProductWeb } from '@fluxion/insight/web';
import { Fragment, type ReactNode } from 'react';

function drawerOf({ metricPanels = {} }: ProductWeb, { kind }: Panel): MetricPanelDrawer {
  return Object.hasOwn(metricPanels, kind) ? (metricPanels[kind] as MetricPanelDrawer) : {};
}

function drawn({ panels = [] }: DashboardMetric, draw: (panel: Panel) => ReactNode) {
  return panels.map((panel) => <Fragment key={panel.kind}>{draw(panel)}</Fragment>);
}

export function selectsPeriod(product: ProductWeb, { panels = [] }: DashboardMetric): boolean {
  return panels.some((panel) => drawerOf(product, panel).selectsPeriod);
}

export function MetricPanelBodies({ product, ...context }: MetricBodyContext & { product: ProductWeb }) {
  return <>{drawn(context.metric, (panel) => drawerOf(product, panel).body?.(panel, context))}</>;
}

export function MetricPanelFooters({
  metric,
  product,
  ...context
}: FooterContext & { metric: DashboardMetric; product: ProductWeb }) {
  return <>{drawn(metric, (panel) => drawerOf(product, panel).footer?.(panel, context))}</>;
}
