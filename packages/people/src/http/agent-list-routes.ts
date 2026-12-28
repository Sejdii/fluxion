import { UsageError } from '@fluxion/insight';
import { bodyOf, type HttpRoutes } from '@fluxion/insight/http';
import type { Context } from 'hono';
import type { AgentEntry, AgentListUseCases } from '#src/domain/index.ts';

export function agentListRoutes(agents: AgentListUseCases): HttpRoutes {
  const answer = async (context: Context, entries: Promise<AgentEntry[]>) => context.json({ agents: await entries });
  return (app) => {
    app.get('/api/agents', (context) => answer(context, agents.list()));
    app.delete('/api/agents', (context) => answer(context, agents.reset()));
    app.post('/api/agents/entries', async (context) => {
      const { entry } = await bodyOf(context);
      if (typeof entry !== 'string') throw new UsageError('The body must be {"entry": "login or email"}');
      return answer(context, agents.add(entry));
    });
    app.delete('/api/agents/entries', (context) => answer(context, agents.remove(context.req.query('name') ?? '')));
  };
}
