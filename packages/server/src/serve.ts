import { DataError } from '@fluxion/insight';
import { serve } from '@hono/node-server';
import type { Hono } from 'hono';
import { cannotStart, PortBusyError } from '#src/errors.ts';

const LOCAL_HOST = '127.0.0.1';

export interface RunningServer {
  url: string;
  close(): Promise<void>;
}

function listenFailure(port: number, error: NodeJS.ErrnoException): DataError {
  if (error.code === 'EADDRINUSE') return new PortBusyError(port, error);
  return new DataError(cannotStart(port, error), { cause: error });
}

export function startServer(app: Hono, port: number): Promise<RunningServer> {
  return new Promise((resolve, reject) => {
    const server = serve({ fetch: app.fetch, port, hostname: LOCAL_HOST }, (info) => {
      const close = () => new Promise<void>((done) => server.close(() => done()));
      resolve({ url: `http://${LOCAL_HOST}:${info.port}`, close });
    });
    server.once('error', (error: NodeJS.ErrnoException) => reject(listenFailure(port, error)));
  });
}
