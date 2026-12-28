import { InMemoryDefaultPortSetting } from '@fluxion/workspace';
import { expect, test } from 'vitest';
import { composeCli } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { outcomeOf, printed } from '#test/run-cli.ts';

async function afterRunning(defaultPort: InMemoryDefaultPortSetting, ...args: string[]) {
  const outcome = await outcomeOf(composeCli(adaptersOver({ defaultPort })), ['port', 'default', ...args]);
  return { outcome, stored: await defaultPort.get() };
}

test('portDefaultShowsThePortYouSet', async () => {
  const result = await afterRunning(new InMemoryDefaultPortSetting(8000));

  expect(result).toEqual({ outcome: printed('Default port: 8000 (set by you)\n'), stored: 8000 });
});

test('portDefaultStoresTheGivenPort', async () => {
  const result = await afterRunning(new InMemoryDefaultPortSetting(), '8000');

  expect(result).toEqual({
    outcome: printed('Default port is now 8000. It applies the next time the dashboard starts.\n'),
    stored: 8000,
  });
});

test('portDefaultResetForgetsTheStoredPort', async () => {
  const result = await afterRunning(new InMemoryDefaultPortSetting(8000), 'reset');

  expect(result).toEqual({
    outcome: printed('Default port is back to the built-in 7437. It applies the next time the dashboard starts.\n'),
    stored: undefined,
  });
});

test('portDefaultShowsTheBuiltInPortWhenNoneIsSet', async () => {
  const result = await afterRunning(new InMemoryDefaultPortSetting());

  expect(result).toEqual({ outcome: printed('Default port: 7437 (built in)\n'), stored: undefined });
});

test('portDefaultStoresRandom', async () => {
  const result = await afterRunning(new InMemoryDefaultPortSetting(), 'random');

  expect(result).toEqual({
    outcome: printed('Default port is now random. It applies the next time the dashboard starts.\n'),
    stored: 'random',
  });
});
