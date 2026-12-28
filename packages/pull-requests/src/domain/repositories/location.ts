import type { RepositoryRef } from '#src/domain/source/pull-request-source.ts';

const LOCATION_NAME = /^([^/\s]+)\/([^/\s]+)\/([^/\s]+)$/;

export function parseLocationName(text: string): RepositoryRef | undefined {
  const [, host, owner, name] = LOCATION_NAME.exec(text) ?? [];
  return host && owner && name ? { host, owner, name } : undefined;
}

export function locationName({ host, owner, name }: RepositoryRef): string {
  return `${host}/${owner}/${name}`;
}

export function sameText(one: string, other: string): boolean {
  return one.toLowerCase() === other.toLowerCase();
}
