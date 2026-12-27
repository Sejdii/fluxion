import type { ProductWeb } from '@fluxion/insight/web';
import { AppView } from './AppView.tsx';
import { useDashboard } from './useDashboard.ts';

export function App({ products }: { products: readonly ProductWeb[] }) {
  return <AppView state={useDashboard(products)} />;
}
