import { MINIMUM_GIT } from '#src/domain/git-history-source.ts';

const VERSION = /(\d+)\.(\d+)/;
const [MINIMUM_MAJOR = 0, MINIMUM_MINOR = 0] = MINIMUM_GIT.split('.').map(Number);

export function isSupportedGit(versionOutput: string): boolean {
  const match = VERSION.exec(versionOutput);
  if (!match) return true;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  return major !== MINIMUM_MAJOR ? major > MINIMUM_MAJOR : minor >= MINIMUM_MINOR;
}
