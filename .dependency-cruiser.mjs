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
      severity: 'error',
      from: { path: '^packages/cli/test/', pathNot: '^packages/cli/test/module/' },
      to: { path: '^packages/cli/src/(composition|config|index)\\.ts$', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'core-tests-only-via-index',
      severity: 'error',
      from: { path: '^packages/core/test/' },
      to: { path: '^packages/core/src/', pathNot: '^packages/core/src/index\\.ts$' },
    },
    {
      name: 'core-imports-nothing-outward',
      severity: 'error',
      from: { path: '^packages/core/' },
      to: { pathNot: '^packages/core/' },
    },
    {
      name: 'core-no-node-builtins',
      severity: 'error',
      from: { path: '^packages/core/' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'core-features-isolated',
      severity: 'error',
      from: { path: '^packages/core/src/features/([^/]+)/' },
      to: { path: '^packages/core/src/features/', pathNot: '^packages/core/src/features/$1/' },
    },
    {
      name: 'core-shared-never-imports-features',
      severity: 'error',
      from: { path: '^packages/core/src/', pathNot: '^packages/core/src/(features/|index\\.ts$|metric-groups\\.ts$)' },
      to: { path: '^packages/core/src/features/' },
    },
    {
      name: 'adapters-import-only-core',
      severity: 'error',
      from: { path: '^packages/adapters/' },
      to: { path: '^packages/(web|cli)/' },
    },
    {
      name: 'adapter-folders-isolated',
      severity: 'error',
      from: { path: '^packages/adapters/src/([^/]+)/' },
      to: { path: '^packages/adapters/src/([^/]+)/', pathNot: '^packages/adapters/src/$1/' },
    },
    {
      name: 'only-cli-imports-adapters',
      severity: 'error',
      from: { path: '^packages/(core|web)/' },
      to: { path: '^packages/adapters/' },
    },
    {
      name: 'web-imports-only-types-from-core',
      severity: 'error',
      from: { path: '^packages/web/' },
      to: { path: '^packages/core/', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'web-no-other-packages',
      severity: 'error',
      from: { path: '^packages/web/' },
      to: { path: '^packages/(adapters|cli)/' },
    },
    {
      name: 'chart-module-only-via-index',
      severity: 'error',
      from: { path: '^packages/web/', pathNot: '^packages/web/src/chart/' },
      to: { path: '^packages/web/src/chart/', pathNot: '^packages/web/src/chart/index\\.ts$' },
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
