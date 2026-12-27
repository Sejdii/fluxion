import { expect, test } from 'vitest';
import { createDashboardPortUseCases, InMemoryDefaultPortSetting, type DefaultPort } from '../../src/domain/index.ts';

function over(defaultPort: InMemoryDefaultPortSetting) {
  return createDashboardPortUseCases({ defaultPort });
}

test('withNothingStoredTheBuiltInPortIsShown', async () => {
  expect(await over(new InMemoryDefaultPortSetting()).show()).toEqual({ port: 7437, builtIn: true });
});

test.each<DefaultPort>([5599, 'random'])('theStoredPort%sIsShownAsSetByTheUser', async (port) => {
  expect(await over(new InMemoryDefaultPortSetting(port)).show()).toEqual({ port, builtIn: false });
});

test('settingThePortStoresIt', async () => {
  const setting = new InMemoryDefaultPortSetting();

  await over(setting).set(5599);

  expect(await setting.get()).toBe(5599);
});

test('resettingRemovesTheStoredPort', async () => {
  const setting = new InMemoryDefaultPortSetting(5599);

  await over(setting).reset();

  expect(await setting.get()).toBeUndefined();
});

test.each<[string, DefaultPort | undefined, number | undefined, number]>([
  ['theBuiltInPortWhenNothingIsSet', undefined, undefined, 7437],
  ['theStoredPortOverTheBuiltInPort', 5599, undefined, 5599],
  ['randomAsPortZero', 'random', undefined, 0],
  ['theRequestedPortOverAStoredNumber', 5599, 4000, 4000],
  ['theRequestedPortOverRandom', 'random', 4000, 4000],
  ['theRequestedPortOverTheBuiltInPort', undefined, 4000, 4000],
  ['requestedPortZeroOverAStoredNumber', 5599, 0, 0],
])('theDashboardStartsOn_%s', async (_name, stored, requested, expected) => {
  expect(await over(new InMemoryDefaultPortSetting(stored)).choose(requested)).toBe(expected);
});

test('aRequestedPortNeedsNoStoredValue', async () => {
  const unreadable = new InMemoryDefaultPortSetting();
  unreadable.get = () => Promise.reject(new Error('the setting was read'));

  expect(await over(unreadable).choose(4000)).toBe(4000);
});
