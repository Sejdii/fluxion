import { createDashboardApp, type DashboardAppOptions } from './dashboard-app.js';
import { startServer, type RunningServer } from './serve.js';
import type { DashboardUseCase } from './use-case.js';

export type DashboardServerOptions = DashboardAppOptions;

export interface DashboardServer {
  request(path: string, init?: RequestInit): Promise<Response>;
  listen(port: number): Promise<RunningServer>;
}

export function createDashboardServer(useCase: DashboardUseCase, options: DashboardServerOptions): DashboardServer {
  const app = createDashboardApp(useCase, options);
  return {
    request: async (path, init) => app.request(path, init),
    listen: (port) => startServer(app, port),
  };
}
