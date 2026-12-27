import type { Hono } from 'hono';

export interface RouteSettings {
  quickAnswerMs: number;
}

export type HttpRoutes = (app: Hono, settings: RouteSettings) => void;
