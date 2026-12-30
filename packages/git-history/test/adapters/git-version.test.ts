import { expect, test } from 'vitest';
import { isSupportedGit } from '#src/adapters/git-version.ts';

test.each([
  ['git version 2.41.0', true],
  ['git version 2.43.0.windows.1', true],
  ['git version 2.39.5 (Apple Git-154)', false],
  ['git version 2.25.1', false],
  ['git version 3.0.0', true],
  ['git version 2.100.0', true],
])('%s is supported: %s', (output, supported) => {
  expect(isSupportedGit(output)).toBe(supported);
});

test('anUnreadableVersionIsTreatedAsSupported', () => {
  expect(isSupportedGit('something else')).toBe(true);
});
