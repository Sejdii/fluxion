import { DataError } from '../errors.js';
import type { PullRequestActivity, RepositoryRef } from '../source/pull-request-source.js';
import type { ExportReader } from './export-store.js';
import { locationName, sameText } from './location.js';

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
    throw new DataError(
      `Export ${file} is complete through ${exported.until}, but is needed through ${until}. Run \`fluxion migration export\` with --force`,
    );
  }
  return exported.pullRequests;
}
