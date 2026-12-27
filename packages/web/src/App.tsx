import type { ProductWeb } from '@fluxion/insight/web';
import { AppView } from './AppView.js';
import { useDashboard } from './useDashboard.js';

export function App({ products }: { products: readonly ProductWeb[] }) {
  return <AppView state={useDashboard(products)} />;
}
