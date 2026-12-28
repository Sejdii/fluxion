import type { ProductWeb } from '@fluxion/insight/web';
import { AppView } from '#src/AppView.tsx';
import type { DashboardSource } from '#src/dashboard-state.ts';
import { useDashboard } from '#src/useDashboard.ts';

export function App({ products, source }: { products: readonly ProductWeb[]; source?: DashboardSource }) {
  return <AppView state={useDashboard(products, source)} />;
}
