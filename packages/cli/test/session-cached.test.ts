import { expect, test } from 'vitest';
import { sessionCached } from '../src/session-cached.js';

const succeeding = (call: number) => Promise.resolve(call);
const failingFirst = (call: number) => (call === 1 ? Promise.reject(new Error('failed')) : Promise.resolve(call));

function counting(load: (call: number) => Promise<number> = succeeding) {
  let calls = 0;
  return sessionCached(() => load((calls += 1)));
}

test('theValueIsLoadedOnceForTheSession', async () => {
  const cached = counting();

  await cached.get();

  expect(await cached.get()).toBe(1);
});

test('clearingLoadsTheValueAgain', async () => {
  const cached = counting();
  await cached.get();

  cached.clear();

  expect(await cached.get()).toBe(2);
});

test('aFailedLoadIsTriedAgain', async () => {
  const cached = counting(failingFirst);
  await expect(cached.get()).rejects.toThrow('failed');

  expect(await cached.get()).toBe(2);
});
