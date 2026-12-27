import type { ExportOutcome, HistoryExportRequest } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { fakeHistoryExport } from '../../pull-requests/test/domain/use-case-fakes.js';
import { fakeDependencies } from './fake-dependencies.js';
import { outcomeOf } from './run-cli.js';

const names = { repository: 'team/web', former: 'old.example.com/team/web' };
const file = 'exports/old.example.com/team/web.json';
const saved: ExportOutcome = { status: 'saved', ...names, pullRequests: 0, until: '2026-03-07', file };
const failed: ExportOutcome = { status: 'failed', ...names, reason: 'rate limit' };

async function exportWith(outcomes: ExportOutcome[], ...args: string[]) {
  const requests: HistoryExportRequest[] = [];
  const dependencies = fakeDependencies({
    history: fakeHistoryExport({
      exportFormer: (request, report) => {
        requests.push(request);
        outcomes.forEach(report);
        return Promise.resolve(outcomes);
      },
    }),
  });
  return { ...(await outcomeOf(dependencies, ['migration', 'export', ...args])), requests };
}

test('exportSaysWhatItSavedAndDidNotFind', async () => {
  const notFound: ExportOutcome = { status: 'notFound', repository: 'team/api', former: 'old.example.com/team/api' };

  const outcome = await exportWith([saved, notFound], '--repos', 'web,api');

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout:
      'team/web: saved old.example.com/team/web, 0 merged pull requests through 2026-03-07, to exports/old.example.com/team/web.json\n' +
      'team/api: old.example.com/team/api was not found\n' +
      'Saved 1, skipped 0, not found 1, failed 0\n',
    requests: [{ repos: ['web', 'api'], force: false }],
  });
});

test('aRerunSaysWhatItSkipped', async () => {
  const outcome = await exportWith([{ status: 'skipped', ...names }], '--repos', 'web');

  expect(outcome.stdout).toBe(
    'team/web: skipped old.example.com/team/web, already recorded (--force exports it again)\nSaved 0, skipped 1, not found 0, failed 0\n',
  );
});

test('forceAsksToExportAgain', async () => {
  const outcome = await exportWith([saved], '--repos', 'web', '--force');

  expect(outcome.requests).toEqual([{ repos: ['web'], force: true }]);
});

test('aFailedExportIsReportedAndExitsWithTheDataError', async () => {
  const outcome = await exportWith([failed], '--repos', 'web');

  expect(outcome).toMatchObject({
    code: 2,
    stdout:
      'team/web: failed to export old.example.com/team/web: rate limit\nSaved 0, skipped 0, not found 0, failed 1\n',
    stderr: 'error: 1 former repository could not be exported\n',
  });
});

test('severalFailuresAreCounted', async () => {
  const outcome = await exportWith([failed, failed], '--repos', 'web,api');

  expect(outcome.stderr).toBe('error: 2 former repositories could not be exported\n');
});

test('theMigrationFlagNamesTheFile', async () => {
  const outcome = await exportWith([saved], '--repos', 'web', '--migration', 'config/moves.yaml');

  expect(outcome.requests[0]?.migration).toBe('config/moves.yaml');
});

test.each([[[]], [['--repos', ',']]])('exportWithoutRepositoriesIsAUsageError %#', async (args) => {
  const outcome = await exportWith([], ...args);

  expect([outcome.code, outcome.stderr, outcome.requests]).toEqual([1, expect.stringContaining('--repos'), []]);
});
