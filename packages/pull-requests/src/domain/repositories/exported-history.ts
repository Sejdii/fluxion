import { DataError } from '@fluxion/insight';
import type { PullRequestActivity, RepositoryRef } from '#src/domain/source/pull-request-source.ts';
import type { ExportReader } from '#src/domain/repositories/export-store.ts';
import { locationName, sameText } from '#src/domain/repositories/location.ts';

export interface StaleExport {
  file: string;
  completeThrough: string;
  neededThrough: string;
}

function staleExportText({ file, completeThrough, neededThrough }: StaleExport, remedy: string): string {
  return `Export ${file} is complete through ${completeThrough}, but is needed through ${neededThrough}. ${remedy}`;
}

export class StaleExportError extends DataError {
  constructor(
    readonly stale: StaleExport,
    readonly subject = '',
    options?: ErrorOptions,
  ) {
    super(subject + staleExportText(stale, 'Export the former repository again, replacing this export'), options);
  }

  prefixedWith(subject: string): StaleExportError {
    return new StaleExportError(this.stale, subject, { cause: this });
  }

  messageWith(remedy: string): string {
    return this.subject + staleExportText(this.stale, remedy);
  }
}

export async function exportedPullRequests(
  reader: ExportReader,
  file: string,
  location: RepositoryRef,
  until: string,
): Promise<PullRequestActivity[]> {
  const exported = await reader.load(file);
  if (!sameText(locationName(exported.repository), locationName(location))) {
    throw new DataError(`Export ${file} holds ${locationName(exported.repository)}, not ${locationName(location)}`);
  }
  if (exported.until < until) {
    throw new StaleExportError({ file, completeThrough: exported.until, neededThrough: until });
  }
  return exported.pullRequests;
}
