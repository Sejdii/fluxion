import type { ProductWeb } from '@fluxion/insight/web';
import { AppView } from '#src/AppView.tsx';
import { useDashboard } from '#src/useDashboard.ts';

export function App({ products }: { products: readonly ProductWeb[] }) {
  return <AppView state={useDashboard(products)} />;
}
