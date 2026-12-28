import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import type { ProductWeb, ViewDrawer } from '@fluxion/insight/web';

export function viewDrawerOf({ views = {} }: ProductWeb, { view }: DashboardMetric): ViewDrawer | undefined {
  return view && Object.hasOwn(views, view.kind) ? views[view.kind] : undefined;
}
