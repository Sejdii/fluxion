import { AppView } from './AppView.tsx';
import { useDashboard } from './useDashboard.ts';

export function App() {
  return <AppView state={useDashboard()} />;
}
