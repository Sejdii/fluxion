import { expect, test } from 'vitest';
import { BUILT_IN_PORT, createDashboardPortUseCases, InMemoryDefaultPortSetting } from '../../src/domain/index.ts';

function ports() {
  return createDashboardPortUseCases({ defaultPort: new InMemoryDefaultPortSetting() });
}

test('theDefaultPortThatWasSetIsShownAndChosen', async () => {
  const useCases = ports();

  await useCases.set(5599);

  expect([await useCases.show(), await useCases.choose()]).toEqual([{ port: 5599, builtIn: false }, 5599]);
});

test('aRequestedPortIsChosenOverTheDefault', async () => {
  const useCases = ports();
  await useCases.set(5599);

  expect(await useCases.choose(4000)).toBe(4000);
});

test('aResetDefaultPortIsTheBuiltInOne', async () => {
  const useCases = ports();
  await useCases.set(5599);

  await useCases.reset();

  expect(await useCases.show()).toEqual({ port: BUILT_IN_PORT, builtIn: true });
});
