import { ANY_FREE_PORT, BUILT_IN_PORT, type DefaultPort, type DefaultPortSetting } from '#src/domain/default-port.ts';

export interface ShownDefaultPort {
  port: DefaultPort;
  builtIn: boolean;
}

async function showDefaultPort(setting: DefaultPortSetting): Promise<ShownDefaultPort> {
  const port = await setting.get();
  return { port: port ?? BUILT_IN_PORT, builtIn: port === undefined };
}

function setDefaultPort(setting: DefaultPortSetting, port: DefaultPort): Promise<void> {
  return setting.set(port);
}

function resetDefaultPort(setting: DefaultPortSetting): Promise<void> {
  return setting.reset();
}

async function chooseDashboardPort(setting: DefaultPortSetting, requested?: number): Promise<number> {
  if (requested !== undefined) return requested;
  const { port } = await showDefaultPort(setting);
  return port === 'random' ? ANY_FREE_PORT : port;
}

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
