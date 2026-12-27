import { cruise } from 'dependency-cruiser';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CONFIG = new URL('../../../.dependency-cruiser.mjs', import.meta.url).href;

function project(files: Record<string, string>): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'dependency-rules-')));
  for (const [path, source] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), source);
  }
  return root;
}

export async function violations(files: Record<string, string>): Promise<string[]> {
  const root = project(files);
  const { default: config } = await import(CONFIG);
  const result = await cruise(['packages'], { baseDir: root, validate: true, ruleSet: config });
  const output = result.output as { summary: { violations: { rule: { name: string } }[] } };
  return output.summary.violations.map((violation) => violation.rule.name);
}
