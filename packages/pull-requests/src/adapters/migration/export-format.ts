import { DataError } from '@fluxion/insight';
import { locationName } from '#src/domain/repositories/location.ts';
import type { PullRequestActivity } from '#src/domain/source/pull-request-source.ts';
import type { RepositoryExport } from '#src/domain/repositories/export-store.ts';
import { isObject, isPullRequest, recordOf } from '#src/adapters/activity-records.ts';
import { repositoryOf } from '#src/adapters/migration/fields.ts';

const FORMAT_VERSION = 2;
const READ_VERSIONS: unknown[] = [1, FORMAT_VERSION];

const isDay = (value: unknown): boolean =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

export function exportText({ repository, until, pullRequests }: RepositoryExport): string {
  return `${JSON.stringify({ version: FORMAT_VERSION, repository: locationName(repository), until, pullRequests: pullRequests.map(recordOf) })}\n`;
}

function documentOf(text: string, file: string): Record<string, unknown> {
  let document: unknown;
  try {
    document = JSON.parse(text);
  } catch (error) {
    throw new DataError(`Export ${file} is broken: it is not valid JSON`, { cause: error });
  }
  if (!isObject(document)) throw new DataError(`Export ${file} is broken: it is not an export`);
  return document;
}

export function exportOf(text: string, file: string): RepositoryExport {
  const document = documentOf(text, file);
  const { version, until, pullRequests } = document;
  if (!READ_VERSIONS.includes(version))
    throw new DataError(
      `Export ${file} has format version ${String(version)}, but this Fluxion reads versions ${READ_VERSIONS.join(' and ')}`,
    );
  if (!isDay(until) || !Array.isArray(pullRequests) || !pullRequests.every(isPullRequest)) {
    throw new DataError(`Export ${file} is broken: it has missing or invalid fields`);
  }
  try {
    return {
      repository: repositoryOf(document, file),
      until: until as string,
      pullRequests: pullRequests as PullRequestActivity[],
    };
  } catch (error) {
    throw new DataError(`Export ${file} is broken: it names no repository`, { cause: error });
  }
}
