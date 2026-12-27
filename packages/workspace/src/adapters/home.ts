import { join } from 'node:path';

const HOME_FOLDER = '.fluxion';

export function fluxionHome(env: Record<string, string | undefined>, homeDirectory: string): string {
  return env['FLUXION_HOME'] || join(homeDirectory, HOME_FOLDER);
}
