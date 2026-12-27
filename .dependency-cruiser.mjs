export default {
  forbidden: [
    { name: 'no-cycles', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'src-never-imports-tests',
      severity: 'error',
      from: { path: '^packages/[^/]+/src/' },
      to: { path: '^packages/[^/]+/test/' },
    },
    {
      name: 'cli-adapter-tests-never-compose',
      comment:
        'Tests that compose the real use cases belong in packages/cli/test/module/; edge cases belong in domain unit tests.',
      severity: 'error',
      from: { path: '^packages/cli/test/', pathNot: '^packages/cli/test/module/' },
      to: { path: '^packages/cli/src/(composition|config|index)\\.ts$', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'pull-requests-features-isolated',
      severity: 'error',
      from: { path: '^packages/pull-requests/src/domain/features/([^/]+)/' },
      to: {
        path: '^packages/pull-requests/src/domain/features/',
        pathNot: '^packages/pull-requests/src/domain/features/$1/',
      },
    },
    {
      name: 'pull-requests-features-only-behind-use-cases',
      severity: 'error',
      from: {
        path: '^packages/pull-requests/src/domain/',
        pathNot:
          '^packages/pull-requests/src/domain/(features/|index\\.ts$|pull-request-(group|metric-use-cases)\\.ts$|metric-query\\.ts$)',
      },
      to: { path: '^packages/pull-requests/src/domain/features/' },
    },
    {
      name: 'pull-requests-use-cases-only-behind-the-entry',
      severity: 'error',
      from: { path: '^packages/pull-requests/src/domain/[^/]+/' },
      to: { path: '^packages/pull-requests/src/domain/[^/]*(use-cases|group)\\.ts$' },
    },
    {
      name: 'pull-requests-calendar-isolated',
      severity: 'error',
      from: { path: '^packages/pull-requests/src/domain/calendar/' },
      to: { pathNot: '^packages/(pull-requests/src/domain/calendar|insight/src/domain)/' },
    },
    {
      name: 'insight-domain-imports-nothing-outward',
      severity: 'error',
      from: { path: '^packages/insight/src/domain/' },
      to: { pathNot: '^packages/insight/src/domain/' },
    },
    {
      name: 'insight-domain-no-node-builtins',
      severity: 'error',
      from: { path: '^packages/insight/src/domain/' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'insight-imports-no-other-module',
      severity: 'error',
      from: { path: '^packages/insight/' },
      to: { path: '^packages/', pathNot: '^packages/insight/' },
    },
    {
      name: 'insight-only-via-entries',
      severity: 'error',
      from: { pathNot: '^packages/insight/' },
      to: {
        path: '^packages/insight/src/',
        pathNot: '^packages/insight/src/(domain|adapters|http|cli)/index\\.ts$|^packages/insight/src/web/index\\.tsx?$',
      },
    },
    {
      name: 'workspace-domain-imports-nothing-outward',
      severity: 'error',
      from: { path: '^packages/workspace/src/domain/' },
      to: { pathNot: '^packages/(workspace|insight)/src/domain/' },
    },
    {
      name: 'workspace-domain-no-node-builtins',
      severity: 'error',
      from: { path: '^packages/workspace/src/domain/' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'workspace-imports-only-insight',
      severity: 'error',
      from: { path: '^packages/workspace/' },
      to: { path: '^packages/', pathNot: '^packages/(workspace|insight|test-git)/' },
    },
    {
      name: 'workspace-only-via-entries',
      severity: 'error',
      from: { pathNot: '^packages/workspace/' },
      to: { path: '^packages/workspace/src/', pathNot: '^packages/workspace/src/(domain|adapters)/index\\.ts$' },
    },
    {
      name: 'people-domain-imports-nothing-outward',
      severity: 'error',
      from: { path: '^packages/people/src/domain/' },
      to: { pathNot: '^packages/(people|insight|workspace)/src/domain/' },
    },
    {
      name: 'people-domain-no-node-builtins',
      severity: 'error',
      from: { path: '^packages/people/src/domain/' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'people-imports-only-insight-and-workspace',
      severity: 'error',
      from: { path: '^packages/people/' },
      to: { path: '^packages/', pathNot: '^packages/(people|insight|workspace)/' },
    },
    {
      name: 'people-only-via-entries',
      severity: 'error',
      from: { pathNot: '^packages/people/' },
      to: { path: '^packages/people/src/', pathNot: '^packages/people/src/(domain|adapters)/index\\.ts$' },
    },
    {
      name: 'git-history-domain-imports-nothing-outward',
      severity: 'error',
      from: { path: '^packages/git-history/src/domain/' },
      to: { pathNot: '^packages/(git-history|insight|workspace|people)/src/domain/' },
    },
    {
      name: 'git-history-domain-no-node-builtins',
      severity: 'error',
      from: { path: '^packages/git-history/src/domain/' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'git-history-imports-only-shared-modules',
      severity: 'error',
      from: { path: '^packages/git-history/' },
      to: { path: '^packages/', pathNot: '^packages/(git-history|insight|workspace|people|test-git|chart)/' },
    },
    {
      name: 'git-history-only-via-entries',
      severity: 'error',
      from: { pathNot: '^packages/git-history/' },
      to: {
        path: '^packages/git-history/src/',
        pathNot:
          '^packages/git-history/src/(domain|adapters|cli)/index\\.ts$|^packages/git-history/src/web/index\\.tsx?$',
      },
    },
    {
      name: 'github-imports-only-insight',
      severity: 'error',
      from: { path: '^packages/github/' },
      to: { path: '^packages/', pathNot: '^packages/(github|insight/src/domain)/' },
    },
    {
      name: 'github-only-via-index',
      severity: 'error',
      from: { pathNot: '^packages/github/' },
      to: { path: '^packages/github/src/', pathNot: '^packages/github/src/index\\.ts$' },
    },
    {
      name: 'only-cli-and-pull-requests-import-github',
      severity: 'error',
      from: {
        path: '^packages/',
        pathNot: '^packages/(github|cli|pull-requests/src/adapters|pull-requests/test/adapters)/',
      },
      to: { path: '^packages/github/' },
    },
    {
      name: 'pull-requests-domain-imports-nothing-outward',
      severity: 'error',
      from: { path: '^packages/pull-requests/src/domain/' },
      to: { pathNot: '^packages/(pull-requests|insight|workspace|people)/src/domain/' },
    },
    {
      name: 'pull-requests-domain-no-node-builtins',
      severity: 'error',
      from: { path: '^packages/pull-requests/src/domain/' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'pull-requests-imports-only-shared-modules',
      severity: 'error',
      from: { path: '^packages/pull-requests/' },
      to: { path: '^packages/', pathNot: '^packages/(pull-requests|insight|workspace|people|github|test-git|chart)/' },
    },
    {
      name: 'pull-requests-only-via-entries',
      severity: 'error',
      from: { pathNot: '^packages/pull-requests/' },
      to: {
        path: '^packages/pull-requests/src/',
        pathNot:
          '^packages/pull-requests/src/(domain|adapters|http|cli)/index\\.ts$|^packages/pull-requests/src/web/index\\.tsx?$',
      },
    },
    {
      name: 'only-cli-imports-cli-parts',
      severity: 'error',
      from: { path: '^packages/', pathNot: '^packages/(cli|[^/]+/src/cli)/' },
      to: { path: '^packages/[^/]+/src/cli/' },
    },
    {
      name: 'cli-parts-never-import-adapters',
      severity: 'error',
      from: { path: '^packages/[^/]+/src/cli/' },
      to: { path: '^packages/[^/]+/src/adapters/' },
    },
    {
      name: 'cli-parts-reach-the-domain-through-its-entry',
      severity: 'error',
      from: { path: '^packages/[^/]+/src/cli/' },
      to: { path: '^packages/[^/]+/src/domain/', pathNot: '^packages/[^/]+/src/domain/index\\.ts$' },
    },
    {
      name: 'only-cli-imports-adapters',
      severity: 'error',
      from: { path: '^packages/(web|server)/' },
      to: { path: '^packages/(insight|workspace|people|pull-requests|git-history)/src/adapters/' },
    },
    {
      name: 'server-imports-only-domain',
      severity: 'error',
      from: { path: '^packages/server/src/' },
      to: {
        path: '^packages/',
        pathNot: '^packages/(server|insight/src/(domain|http)|(workspace|people|pull-requests)/src/domain)/',
      },
    },
    {
      name: 'server-tests-may-also-use-pull-requests-doubles',
      severity: 'error',
      from: { path: '^packages/server/test/' },
      to: {
        path: '^packages/',
        pathNot:
          '^packages/(server|insight/src/(domain|http)|(workspace|people|pull-requests)/src/domain|pull-requests/test/domain)/',
      },
    },
    {
      name: 'http-parts-never-import-adapters',
      severity: 'error',
      from: { path: '^packages/[^/]+/src/http/' },
      to: { path: '^packages/[^/]+/src/adapters/' },
    },
    {
      name: 'adapters-never-import-http-parts',
      severity: 'error',
      from: { path: '^packages/[^/]+/src/adapters/' },
      to: { path: '^packages/[^/]+/src/http/' },
    },
    {
      name: 'only-cli-imports-server',
      severity: 'error',
      from: { path: '^packages/', pathNot: '^packages/(cli|server)/' },
      to: { path: '^packages/server/' },
    },
    {
      name: 'server-only-via-index',
      severity: 'error',
      from: { pathNot: '^packages/server/src/' },
      to: { path: '^packages/server/src/', pathNot: '^packages/server/src/index\\.ts$' },
    },
    {
      name: 'web-imports-only-types-from-domain',
      severity: 'error',
      from: { path: '^packages/web/' },
      to: {
        path: '^packages/(insight|workspace|people|pull-requests|git-history)/',
        pathNot: '^packages/(pull-requests|git-history)/src/web/index\\.tsx$',
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'only-web-imports-web-parts',
      severity: 'error',
      from: { path: '^packages/', pathNot: '^packages/(web|(pull-requests|git-history)/src/web)/' },
      to: { path: '^packages/(pull-requests|git-history)/src/web/' },
    },
    {
      name: 'product-web-imports-only-domain-insight-and-chart',
      severity: 'error',
      from: { path: '^packages/(pull-requests|git-history)/src/web/' },
      to: {
        path: '^packages/',
        pathNot: '^packages/($1/src/(web|domain)|insight/src/(domain|web)|chart)/',
      },
    },
    {
      name: 'product-web-imports-only-types-from-domain',
      severity: 'error',
      from: { path: '^packages/(pull-requests|git-history)/src/web/' },
      to: { path: '^packages/[^/]+/src/(domain|web/index\\.ts$)', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'only-web-parts-of-products-import-chart',
      severity: 'error',
      from: { path: '^packages/(pull-requests|git-history)/', pathNot: '^packages/[^/]+/src/web/' },
      to: { path: '^packages/chart/' },
    },
    {
      name: 'web-no-other-packages',
      severity: 'error',
      from: { path: '^packages/web/' },
      to: { path: '^packages/(cli|github)/' },
    },
    {
      name: 'only-tests-import-test-git',
      comment: 'The git sandbox is test support and never ships.',
      severity: 'error',
      from: { path: '^packages/', pathNot: '^packages/(test-git|[^/]+/test)/' },
      to: { path: '^packages/test-git/' },
    },
    {
      name: 'test-git-imports-only-node-builtins',
      severity: 'error',
      from: { path: '^packages/test-git/' },
      to: { pathNot: '^packages/test-git/', dependencyTypesNot: ['core'] },
    },
    {
      name: 'test-git-only-via-index',
      severity: 'error',
      from: { pathNot: '^packages/test-git/' },
      to: { path: '^packages/test-git/src/', pathNot: '^packages/test-git/src/index\\.ts$' },
    },
    {
      name: 'chart-module-only-via-index',
      severity: 'error',
      from: { pathNot: '^packages/chart/' },
      to: { path: '^packages/chart/src/', pathNot: '^packages/chart/src/index\\.ts$' },
    },
    {
      name: 'chart-imports-no-other-module',
      severity: 'error',
      from: { path: '^packages/chart/' },
      to: { path: '^packages/', pathNot: '^packages/chart/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    exclude: { path: '(^|/)(dist|coverage|node_modules)/' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
      extensions: ['.ts', '.tsx', '.js'],
    },
  },
};
