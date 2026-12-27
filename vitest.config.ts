import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    expect: { requireAssertions: true },
    sequence: { shuffle: true },
    unstubGlobals: true,
    projects: [
      { extends: true, test: { name: 'core', include: ['packages/core/test/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'insight', include: ['packages/insight/test/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'workspace', include: ['packages/workspace/test/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'people', include: ['packages/people/test/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'github', include: ['packages/github/test/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'pull-requests', include: ['packages/pull-requests/test/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'git-history', include: ['packages/git-history/test/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'adapters', include: ['packages/adapters/test/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'chart', include: ['packages/chart/test/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'web', include: ['packages/web/test/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'cli', include: ['packages/cli/test/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'server', include: ['packages/server/test/**/*.test.{ts,tsx}'] } },
      { extends: true, test: { name: 'scripts', include: ['scripts/test/**/*.test.ts'] } },
    ],
    coverage: {
      provider: 'v8',
      include: [
        'packages/core/**/*.ts',
        'packages/{insight,workspace,people,pull-requests,git-history}/src/domain/**/*.ts',
      ],
      exclude: [
        '**/*.test.ts',
        'packages/core/test/read-pull-requests.ts',
        'packages/core/test/use-case-fakes.ts',
        'packages/core/test/use-cases/dashboard-world.ts',
      ],
      thresholds: { 100: true },
    },
  },
});
