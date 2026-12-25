import { expect, test } from 'vitest';
import { createDashboardServer, PortBusyError } from '../src/index.js';
import { fakeDependencies } from './fake-dependencies.js';

const server = createDashboardServer(fakeDependencies(), { staticRoot: '/srv/web', metricOptions: [] });

test('aBusyPortFailsNamingThePortAndNeverFallsBack', async () => {
  const taken = await server.listen(0);
  const port = Number(new URL(taken.url).port);

  try {
    const failure = await server.listen(port).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(PortBusyError);
    expect(failure).toMatchObject({ port, message: expect.stringMatching(`port ${port}.*The port is busy$`) });
  } finally {
    await taken.close();
  }
});

test('otherFailuresToListenAreNotReportedAsABusyPort', async () => {
  await expect(server.listen(70000)).rejects.not.toBeInstanceOf(PortBusyError);
});
