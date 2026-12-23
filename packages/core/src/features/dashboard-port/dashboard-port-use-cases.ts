import { BUILT_IN_PORT, type DefaultPort, type DefaultPortSetting } from '../../default-port.js';

const ANY_FREE_PORT = 0;

export interface ShownDefaultPort {
  port: DefaultPort;
  builtIn: boolean;
}

export async function showDefaultPort(setting: DefaultPortSetting): Promise<ShownDefaultPort> {
  const port = await setting.get();
  return { port: port ?? BUILT_IN_PORT, builtIn: port === undefined };
}

export function setDefaultPort(setting: DefaultPortSetting, port: DefaultPort): Promise<void> {
  return setting.set(port);
}

export function resetDefaultPort(setting: DefaultPortSetting): Promise<void> {
  return setting.reset();
}

export async function chooseDashboardPort(setting: DefaultPortSetting, requested?: number): Promise<number> {
  if (requested !== undefined) return requested;
  const { port } = await showDefaultPort(setting);
  return port === 'random' ? ANY_FREE_PORT : port;
}
