import { expect, test } from 'vitest';
import { createSprintUseCases, InMemorySprintSetting } from '../../src/domain/index.js';

function sprints() {
  return createSprintUseCases({ sprint: new InMemorySprintSetting(), now: () => new Date('2026-05-20T10:00:00Z') });
}

test('theSprintThatWasSetIsShown', async () => {
  const useCases = sprints();

  await useCases.set('2026-05-04', '2026-05-15');

  expect((await useCases.show())?.current).toEqual({ since: '2026-05-18', until: '2026-05-31' });
});

test('aResetSprintIsNoLongerShown', async () => {
  const useCases = sprints();
  await useCases.set('2026-05-04', '2026-05-15');

  await useCases.reset();

  expect(await useCases.show()).toBeUndefined();
});
