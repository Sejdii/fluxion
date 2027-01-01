import { readdirSync } from 'node:fs';
import { checkAdrNumbers } from '#scripts/adr-numbers.ts';

const lines = checkAdrNumbers(readdirSync('docs/adr'));
for (const line of lines) console.log(line);
if (lines.length > 0) process.exitCode = 1;
