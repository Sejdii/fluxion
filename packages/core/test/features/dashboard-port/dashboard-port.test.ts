import { expect, test } from 'vitest';
import { InMemoryDefaultPortSetting, type DefaultPort } from '../../../src/index.js';
import {
  chooseDashboardPort,
  resetDefaultPort,
  setDefaultPort,
  showDefaultPort,
} from '../../../src/features/dashboard-port/dashboard-port-use-cases.js';

test('withNothingStoredTheBuiltInPortIsShown', async () => {
  expect(await showDefaultPort(new InMemoryDefaultPortSetting())).toEqual({ port: 7437, builtIn: true });
});

test.each<DefaultPort>([5599, 'random'])('theStoredPort%sIsShownAsSetByTheUser', async (port) => {
  expect(await showDefaultPort(new InMemoryDefaultPortSetting(port))).toEqual({ port, builtIn: false });
});

test('settingThePortStoresIt', async () => {
  const setting = new InMemoryDefaultPortSetting();

  await setDefaultPort(setting, 5599);

  expect(await setting.get()).toBe(5599);
});

test('resettingRemovesTheStoredPort', async () => {
  const setting = new InMemoryDefaultPortSetting(5599);

  await resetDefaultPort(setting);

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
  expect(await chooseDashboardPort(new InMemoryDefaultPortSetting(stored), requested)).toBe(expected);
});

test('aRequestedPortNeedsNoStoredValue', async () => {
  const unreadable = new InMemoryDefaultPortSetting();
  unreadable.get = () => Promise.reject(new Error('the setting was read'));

  expect(await chooseDashboardPort(unreadable, 4000)).toBe(4000);
});
