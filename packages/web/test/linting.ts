import { ESLint } from 'eslint';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const loadConfigOutsideTestTimeouts = () => new ESLint({ cwd: ROOT }).calculateConfigForFile('eslint.config.js');
await loadConfigOutsideTestTimeouts();

export function lintingWith(...rules: string[]) {
  const eslint = new ESLint({
    cwd: ROOT,
    ruleFilter: ({ ruleId }) => rules.includes(ruleId),
    overrideConfig: { languageOptions: { parserOptions: { projectService: false } } },
  });

  return async (source: string, filePath = 'packages/web/test/sample.ts'): Promise<string[]> => {
    const [result] = await eslint.lintText(source, { filePath });
    return result?.messages.map((message) => message.ruleId ?? message.message) ?? [];
  };
}
