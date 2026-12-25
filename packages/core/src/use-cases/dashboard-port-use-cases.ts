import type { DefaultPort, DefaultPortSetting } from '../default-port.js';
import {
  chooseDashboardPort,
  resetDefaultPort,
  setDefaultPort,
  showDefaultPort,
  type ShownDefaultPort,
} from '../features/dashboard-port/dashboard-port-use-cases.js';

export interface DashboardPortUseCases {
  show(): Promise<ShownDefaultPort>;
  set(port: DefaultPort): Promise<void>;
  reset(): Promise<void>;
  choose(requested?: number): Promise<number>;
}

export interface DashboardPortUseCasePorts {
  defaultPort: DefaultPortSetting;
}

export function createDashboardPortUseCases({ defaultPort }: DashboardPortUseCasePorts): DashboardPortUseCases {
  return {
    show: () => showDefaultPort(defaultPort),
    set: (port) => setDefaultPort(defaultPort, port),
    reset: () => resetDefaultPort(defaultPort),
    choose: (requested) => chooseDashboardPort(defaultPort, requested),
  };
}
