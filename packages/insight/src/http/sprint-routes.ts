import type { Context } from 'hono';
import { UsageError, type SprintUseCases } from '#src/domain/index.ts';
import { bodyOf } from '#src/http/body.ts';
import type { HttpRoutes } from '#src/http/routes.ts';

export function sprintRoutes(sprint: Pick<SprintUseCases, 'show' | 'set'>, timeZone: string | undefined): HttpRoutes {
  const zoneOf = (context: Context) => context.req.query('timezone') || timeZone || undefined;
  return (app) => {
    app.get('/api/sprint', async (context) => context.json({ sprint: (await sprint.show(zoneOf(context))) ?? null }));
    app.put('/api/sprint', async (context) => {
      const { start, end } = await bodyOf(context);
      if (typeof start !== 'string' || typeof end !== 'string')
        throw new UsageError('The body must be {"start": "YYYY-MM-DD", "end": "YYYY-MM-DD"}');
      return context.json({ sprint: await sprint.set(start, end, zoneOf(context)) });
    });
  };
}
