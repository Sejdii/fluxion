import { answerError, type HttpRoutes, type RouteSettings } from '@fluxion/insight/http';
import { Hono } from 'hono';

export function hosted(routes: HttpRoutes, settings: RouteSettings = { quickAnswerMs: 1000 }) {
  const app = new Hono();
  routes(app, settings);
  app.onError(answerError);
  return async (path: string, init?: RequestInit) => app.request(path, init);
}
