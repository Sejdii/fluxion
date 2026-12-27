import { DataError } from '@fluxion/insight';

export class PortBusyError extends DataError {
  constructor(
    readonly port: number,
    cause: Error,
  ) {
    super(`${cannotStart(port, cause)}. The port is busy`, { cause });
  }
}

export function cannotStart(port: number, cause: Error): string {
  return `Cannot start the dashboard on port ${port}: ${cause.message}`;
}
