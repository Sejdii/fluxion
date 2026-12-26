import { AppView } from './AppView.js';
import { useDashboard } from './useDashboard.js';

export function App() {
  return <AppView state={useDashboard()} />;
}
