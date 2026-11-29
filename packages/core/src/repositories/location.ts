import type { RepositoryRef } from '../source/pull-request-source.js';

export function locationName({ host, owner, name }: RepositoryRef): string {
  return `${host}/${owner}/${name}`;
}

export function sameText(one: string, other: string): boolean {
  return one.toLowerCase() === other.toLowerCase();
}
