import { execFileSync } from 'node:child_process';

export default function buildSoSpecsNeverServeAStaleBundle(): void {
  execFileSync('pnpm', ['run', 'build'], { stdio: 'inherit' });
}
