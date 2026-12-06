import { createServer } from 'node:net';
import { Hono } from 'hono';
import { expect, test } from 'vitest';
import { startServer } from '../src/http/serve.js';

test('aBusyPortFailsWithHintsToUseAFreePortAndNeverFallsBack', async () => {
  const taken = await startServer(new Hono(), 0);
  const port = Number(new URL(taken.url).port);

  try {
    await expect(startServer(new Hono(), port)).rejects.toThrow(
      new RegExp(`port ${port}.*busy.*--port 0.*fluxion port default random`),
    );
  } finally {
    await taken.close();
  }
});

test('theBusyHintIsNotAddedToOtherFailures', async () => {
  const blocker = createServer();
  await new Promise<void>((resolve) => blocker.listen(0, '127.0.0.1', resolve));
  await new Promise<void>((resolve) => blocker.close(() => resolve()));

  await expect(startServer(new Hono(), 70000)).rejects.not.toThrow(/busy/);
});
