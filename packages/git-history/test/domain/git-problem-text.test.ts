import { expect, test } from 'vitest';
import { gitProblemText } from '#src/domain/metrics/lines-changed.ts';

test('anOldGitNamesTheRepositoryAndTheMinimumVersion', () => {
  expect(gitProblemText('app', 'oldGit')).toBe('app needs git 2.41 or newer, but an older git is installed');
});
