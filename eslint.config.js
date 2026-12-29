import js from '@eslint/js';
import { URL } from 'node:url';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import noComments from './eslint-rules/no-comments.js';
import noJsForTypescript from './eslint-rules/no-js-for-typescript.js';
import noMetricId, { metricIdsIn } from './eslint-rules/no-metric-id.js';
import noRelativeImport from './eslint-rules/no-relative-import.js';
import { defineConfig } from 'eslint/config';

const limits = {
  'max-lines-per-function': ['error', 30],
  'max-lines': ['error', 300],
  'max-params': ['error', 4],
  'max-depth': ['error', 3],
  complexity: ['error', 10],
};

const testCode = ['packages/*/test/**/*.{ts,tsx}', 'scripts/test/**/*.ts', 'e2e/**/*.ts'];

const NO_DELAY = 'Fixed delays are banned in tests. Wait for a condition with a timeout.';
const NO_WILDCARD = 'Wildcards hide wrong arguments. Use the exact expected values.';
const NO_CALL_CHECK =
  'Verify the returned value or changed state. If the call is the observable result, disable this line with that reason.';

const NO_BRANCH =
  'Conditions and loops are banned inside a test. Write one test for each case, or move the logic into a helper. If neither works, disable this line with the reason.';

const TEST_NAME = '/^(test|it)$/';
const TEST_MODIFIER = '/^(only|skip|fixme|fail|fails|concurrent|sequential|shuffle)$/';
const TEST_FACTORY = '/^(each|for|skipIf|runIf)$/';
const testCallees = [
  `[callee.name=${TEST_NAME}]`,
  `[callee.object.name=${TEST_NAME}][callee.property.name=${TEST_MODIFIER}]`,
  `[callee.object.object.name=${TEST_NAME}][callee.object.property.name=${TEST_MODIFIER}][callee.property.name=${TEST_MODIFIER}]`,
  `[callee.callee.object.name=${TEST_NAME}][callee.callee.property.name=${TEST_FACTORY}]`,
  `[callee.callee.object.object.name=${TEST_NAME}][callee.callee.property.name=${TEST_FACTORY}]`,
  `[callee.tag.object.name=${TEST_NAME}][callee.tag.property.name=/^(each|for)$/]`,
];
const branches = [
  'IfStatement',
  'SwitchStatement',
  'ConditionalExpression',
  'ForStatement',
  'ForInStatement',
  'ForOfStatement',
  'WhileStatement',
  'DoWhileStatement',
  "CallExpression[callee.property.name='forEach']",
];
const insideTest = `CallExpression[arguments.0.type!=/Function/]:matches(${testCallees.join(', ')}) > :function`;

const bannedInTests = [
  { selector: `${insideTest} :matches(${branches.join(', ')})`, message: NO_BRANCH },
  { selector: 'CallExpression[callee.name=/^(setTimeout|setInterval)$/]', message: NO_DELAY },
  {
    selector:
      'CallExpression[callee.object.name=/^(globalThis|window)$/][callee.property.name=/^(setTimeout|setInterval)$/]',
    message: NO_DELAY,
  },
  { selector: "CallExpression[callee.property.name='waitForTimeout']", message: NO_DELAY },
  { selector: 'ImportDeclaration[source.value=/^(node:)?timers/]', message: NO_DELAY },
  {
    selector:
      "CallExpression[callee.property.name=/CalledWith$|CalledExactlyOnceWith$|^lastCalledWith$|^nthCalledWith$/] CallExpression[callee.object.name='expect'][callee.property.name=/^(any|anything)$/]",
    message: NO_WILDCARD,
  },
];

const NO_CLI_SYNTAX =
  'A domain names no flag or command of the CLI. Report the facts in an error and let the adapter word it.';
const cliSyntax = '/--([a-z]|$)|\\bfluxion /';
const cliSyntaxInDomain = [
  { selector: `Literal[value=${cliSyntax}]`, message: NO_CLI_SYNTAX },
  { selector: `TemplateElement[value.raw=${cliSyntax}]`, message: NO_CLI_SYNTAX },
];

const NO_NULL =
  'A domain has no null. Use undefined or an optional field where a value is just absent, a named type where the absence means something, and translate an outside null in the adapter.';
const nullInDomain = [
  { selector: 'TSNullKeyword', message: NO_NULL },
  { selector: "Literal[raw='null']", message: NO_NULL },
];

const bannedInDomain = [...cliSyntaxInDomain, ...nullInDomain];

const NO_PORT_DOUBLE =
  'Take this double from the port builder of the module (portsOver in pull-requests, ports in git-history), so that a new port changes the builder only.';
const builtPortDoubles = `/^InMemory(${[
  'AgentListSetting',
  'AutoSaveSetting',
  'Checkouts',
  'ExportStore',
  'GitHistorySource',
  'LocalCache',
  'PublicHolidays',
  'PullRequestSource',
  'RepositoryFinder',
  'RepositoryLocator',
  'SprintSetting',
].join('|')})$/`;
const portDoublesInTests = [{ selector: `NewExpression[callee.name=${builtPortDoubles}]`, message: NO_PORT_DOUBLE }];

const NO_PAGE_SEARCH =
  'Hold the element in a ref instead of searching the page for it. If React did not render it, disable this line with that reason.';
const pageSearchInWeb = [
  {
    selector: 'CallExpression[callee.property.name=/^(querySelector|querySelectorAll|closest)$/]',
    message: NO_PAGE_SEARCH,
  },
];

const NO_BEHAVIOUR = 'The index offers behaviour only through use cases. Export only types from a feature.';
const fromBehaviour = '[source.value=/features\\u002F/]';
const behaviourInIndex = [
  `ExportNamedDeclaration[exportKind='value']${fromBehaviour} > ExportSpecifier[exportKind='value']`,
  `ExportAllDeclaration[exportKind='value']${fromBehaviour}`,
  `ImportDeclaration[importKind='value']${fromBehaviour}`,
].map((selector) => ({ selector, message: NO_BEHAVIOUR }));

const NO_FACTORY =
  'Only the composition root creates use cases. Take the interface as a parameter and let composition.ts pass it in.';
const factories = '^(create\\w*UseCases|create\\w*Group|createFetchedActivity|readStartingValues)$';

const metricDefinitions = [
  'packages/pull-requests/src/domain/metrics/definitions',
  'packages/git-history/src/domain/metrics/definitions',
].map((folder) => ({ folder, ids: metricIdsIn(new URL(`${folder}/`, import.meta.url)) }));
const ordinaryWords = ['comments', 'reviewers', 'commits'];

const metricIdRule = (definitions) => ({
  'fluxion/no-metric-id': ['error', { ids: definitions.flatMap(({ ids }) => ids), ordinaryWords }],
});

const callMatchers = [
  'toHaveBeenCalled',
  'toHaveBeenCalledTimes',
  'toHaveBeenCalledWith',
  'toHaveBeenCalledOnce',
  'toHaveBeenCalledExactlyOnceWith',
  'toHaveBeenLastCalledWith',
  'toHaveBeenNthCalledWith',
  'toHaveBeenCalledBefore',
  'toHaveBeenCalledAfter',
  'toBeCalled',
  'toBeCalledTimes',
  'toBeCalledWith',
  'lastCalledWith',
  'nthCalledWith',
];

const bannedTestProperties = [
  ...callMatchers.map((property) => ({ property, message: NO_CALL_CHECK })),
  ...['mock', 'doMock'].map((property) => ({
    object: 'vi',
    property,
    message:
      'Pass a real implementation or an in-memory substitute. If only a module mock works, disable this line with the reason.',
  })),
];

const misplacedTests = [
  'packages/*/src/**/*.{test,spec}.{ts,tsx}',
  'packages/*/test/**/*.spec.{ts,tsx}',
  'packages/**/__tests__/**/*.{ts,tsx}',
];

export default defineConfig(
  { ignores: ['**/dist/**', 'coverage/**', 'test-results/**', '.claude/**', '.gate-logs/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: {
      fluxion: {
        rules: {
          'no-comments': noComments,
          'no-js-for-typescript': noJsForTypescript,
          'no-metric-id': noMetricId,
          'no-relative-import': noRelativeImport,
        },
      },
    },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: { 'fluxion/no-comments': 'error', 'fluxion/no-js-for-typescript': 'error' },
  },
  { files: ['**/*.{ts,tsx}'], rules: limits },
  { files: ['**/*.{ts,tsx,mts,cts}'], rules: { 'fluxion/no-relative-import': 'error' } },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: { '@typescript-eslint/no-deprecated': 'error' },
  },
  {
    files: ['packages/{insight,workspace,people,pull-requests,git-history}/src/domain/**/*.ts'],
    rules: { 'no-restricted-syntax': ['error', ...bannedInDomain] },
  },
  {
    files: ['packages/pull-requests/src/domain/index.ts'],
    rules: { 'no-restricted-syntax': ['error', ...bannedInDomain, ...behaviourInIndex] },
  },
  {
    files: ['packages/web/src/**/*.{ts,tsx}', 'packages/*/src/web/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...pageSearchInWeb] },
  },
  {
    files: [
      'packages/server/src/**/*.ts',
      'packages/cli/src/**/*.ts',
      'packages/*/src/http/**/*.ts',
      'packages/*/src/cli/**/*.ts',
    ],
    ignores: ['packages/cli/src/composition.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@fluxion/insight',
                '@fluxion/workspace',
                '@fluxion/people',
                '@fluxion/pull-requests',
                '@fluxion/git-history',
                '**/domain/index.ts',
              ],
              importNamePattern: factories,
              message: NO_FACTORY,
            },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/*/src/**/*.{ts,tsx}', 'scripts/**/*.ts'],
    ignores: [...metricDefinitions.map(({ folder }) => `${folder}/**`), ...testCode],
    rules: metricIdRule(metricDefinitions),
  },
  ...metricDefinitions.map((own) => ({
    files: [`${own.folder}/**`],
    rules: metricIdRule(metricDefinitions.filter((other) => other !== own)),
  })),
  {
    files: testCode,
    rules: {
      'no-restricted-syntax': ['error', ...bannedInTests],
      'no-restricted-properties': ['error', ...bannedTestProperties],
    },
  },
  {
    files: ['packages/{pull-requests,git-history}/test/**/*.test.ts'],
    rules: { 'no-restricted-syntax': ['error', ...bannedInTests, ...portDoublesInTests] },
  },
  {
    files: misplacedTests,
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Program',
          message: 'Tests live in packages/<name>/test and are named <behavior>.test.ts or .test.tsx.',
        },
      ],
    },
  },
  { files: ['**/*.cjs'], languageOptions: { globals: globals.node } },
  {
    files: ['packages/{chart,web}/**/*.{ts,tsx}', 'packages/*/src/web/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-import-type-side-effects': 'error',
    },
  },
);
