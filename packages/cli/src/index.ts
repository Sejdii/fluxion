import { isLowSample } from '@fluxion/insight';

export const cliReady = !isLowSample(5);
export { composeDashboard, startDashboard } from '#src/composition.ts';
