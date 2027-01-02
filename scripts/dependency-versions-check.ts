import { globSync, readFileSync } from 'node:fs';
import { checkDependencyVersions } from '#scripts/dependency-versions.ts';

const paths = ['package.json', ...globSync('packages/*/package.json').sort()];
const lines = checkDependencyVersions(paths.map((path) => ({ ...JSON.parse(readFileSync(path, 'utf8')), path })));
for (const line of lines) console.log(line);
if (lines.length > 0) process.exitCode = 1;
