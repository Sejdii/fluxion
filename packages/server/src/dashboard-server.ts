import { createDashboardApp, type DashboardAppOptions } from './dashboard-app.js';
import { startServer, type RunningServer } from './serve.js';
import type { ServerDependencies } from './server-dependencies.js';

export type DashboardServerOptions = DashboardAppOptions;

export interface DashboardServer {
  request(path: string, init?: RequestInit): Promise<Response>;
  listen(port: number): Promise<RunningServer>;
}

export function createDashboardServer(
  dependencies: ServerDependencies,
  options: DashboardServerOptions,
): DashboardServer {
  const app = createDashboardApp(dependencies, options);
  return {
    request: async (path, init) => app.request(path, init),
    listen: (port) => startServer(app, port),
  };
}
