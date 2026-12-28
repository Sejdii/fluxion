import { InMemorySprintSetting } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { composeCli } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { outcomeOf, printed } from '#test/run-cli.ts';

const SPRINT = { start: '2026-05-04', end: '2026-05-15' };
const SHOWN = 'Sprint: 2026-05-04 to 2026-05-15, repeating every 14 days\nCurrent sprint: 2026-05-18 to 2026-05-31\n';

async function afterRunning(sprint: InMemorySprintSetting, ...args: string[]) {
  const outcome = await outcomeOf(composeCli(adaptersOver({ sprint })), ['sprint', ...args]);
  return { outcome, stored: await sprint.get() };
}

test('sprintShowsTheStoredSprintAndTheCurrentOne', async () => {
  const result = await afterRunning(new InMemorySprintSetting(SPRINT));

  expect(result).toEqual({ outcome: printed(SHOWN), stored: SPRINT });
});

test('sprintSetStoresTheSprint', async () => {
  const result = await afterRunning(new InMemorySprintSetting(), 'set', SPRINT.start, SPRINT.end);

  expect(result).toEqual({ outcome: printed(`Sprint is now set.\n${SHOWN}`), stored: SPRINT });
});

test('sprintResetRemovesTheSprint', async () => {
  const result = await afterRunning(new InMemorySprintSetting(SPRINT), 'reset');

  expect(result).toEqual({ outcome: printed('Sprint is removed.\n'), stored: undefined });
});

test('sprintWithNoneSetSaysHowToSetOne', async () => {
  const result = await afterRunning(new InMemorySprintSetting());

  expect(result).toEqual({
    outcome: printed('No sprint is set. Run fluxion sprint set <start> <end>\n'),
    stored: undefined,
  });
});
