import { devNull } from 'node:os';

const FIXED_DATE = '2026-01-01T12:00:00Z';
const AUTHOR = { name: 'Ann', email: 'ann@example.com' };

export function isolatedEnvironment(): NodeJS.ProcessEnv {
  const inherited = Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'));
  return {
    ...Object.fromEntries(inherited),
    GIT_CONFIG_GLOBAL: devNull,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: AUTHOR.name,
    GIT_AUTHOR_EMAIL: AUTHOR.email,
    GIT_AUTHOR_DATE: FIXED_DATE,
    GIT_COMMITTER_NAME: AUTHOR.name,
    GIT_COMMITTER_EMAIL: AUTHOR.email,
    GIT_COMMITTER_DATE: FIXED_DATE,
  };
}

export function datedEnvironment(date: string | undefined): NodeJS.ProcessEnv {
  const env = isolatedEnvironment();
  return date === undefined ? env : { ...env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date };
}
