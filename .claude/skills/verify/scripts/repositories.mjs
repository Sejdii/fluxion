import path from 'node:path';
import process from 'node:process';
import { tsImport } from 'tsx/esm/api';

const TEST_GIT = '../../../../packages/test-git/src/index.ts';
const OWNER = 'fluxion-verify';
const DAY_MS = 24 * 60 * 60 * 1000;
const OLDEST_DAYS_AGO = 360;

const [runFolder, countGiven] = process.argv.slice(2);
const count = Number(countGiven);
if (!runFolder || !Number.isInteger(count) || count < 1) {
  console.error('usage: repositories.mjs <run folder> <count>');
  process.exit(1);
}

const { createRepo } = await tsImport(TEST_GIT, import.meta.url);

function addHistory(repo, index) {
  const commits = 20 + ((index * 7) % 30);
  for (let commit = 0; commit < commits; commit += 1) {
    const daysAgo = 1 + Math.round((OLDEST_DAYS_AGO * (commits - 1 - commit)) / (commits - 1));
    const lines = 5 + ((index * 7 + commit * 13) % 60);
    repo.commit({
      on: new Date(Date.now() - daysAgo * DAY_MS).toISOString(),
      files: { [`file-${commit % 3}.txt`]: lines },
    });
  }
}

for (let index = 1; index <= count; index += 1) {
  const name = `repo-${String(index).padStart(2, '0')}`;
  const repo = createRepo(path.resolve(runFolder, name)).remote('origin', `git@github.com:${OWNER}/${name}.git`);
  addHistory(repo, index);
  console.log(repo.directory);
}
