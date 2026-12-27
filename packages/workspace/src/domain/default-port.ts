export const BUILT_IN_PORT = 7437;
export const ANY_FREE_PORT = 0;
export const MIN_DEFAULT_PORT = 1024;
export const MAX_PORT = 65535;

export type DefaultPort = number | 'random';

export interface DefaultPortSetting {
  get(): Promise<DefaultPort | undefined>;
  set(port: DefaultPort): Promise<void>;
  reset(): Promise<void>;
}

export class InMemoryDefaultPortSetting implements DefaultPortSetting {
  constructor(private port?: DefaultPort) {}

  get(): Promise<DefaultPort | undefined> {
    return Promise.resolve(this.port);
  }

  set(port: DefaultPort): Promise<void> {
    this.port = port;
    return Promise.resolve();
  }

  reset(): Promise<void> {
    delete this.port;
    return Promise.resolve();
  }
}

export function isValidDefaultPort(value: unknown): value is DefaultPort {
  if (value === 'random') return true;
  return Number.isInteger(value) && (value as number) >= MIN_DEFAULT_PORT && (value as number) <= MAX_PORT;
}
