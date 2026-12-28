import { DataError, type DateRange, type InstantRange } from '@fluxion/insight';
import type {
  FetchedPullRequest,
  PullRequestActivity,
  PullRequestSource,
  RepositoryRef,
} from '#src/domain/source/pull-request-source.ts';
import type { GithubApi } from '@fluxion/github';
import {
  GITHUB_SEARCH_RESULT_LIMIT,
  MERGED_PULL_REQUEST_COUNT_DOCUMENT,
  MERGED_PULL_REQUESTS_DOCUMENT,
  PULL_REQUEST_DOCUMENT,
  REPOSITORY_DOCUMENT,
  countVariables,
  repositoryVariables,
  toExistence,
  pullRequestVariables,
  toActivity,
  toFetched,
  toPullRequestResponse,
  searchVariables,
  toCount,
  toPage,
  type MergedPullRequestsPage,
} from '#src/adapters/github/merged-pull-requests-search.ts';
import { NestedConnectionPages, RateLimitGuard } from '#src/adapters/github/nested-connection-pages.ts';

function tooManyResults(repository: RepositoryRef, range: DateRange, count: number): DataError {
  return new DataError(
    `${repository.owner}/${repository.name} has ${count} merged pull requests between ${range.since} and ${range.until}, ` +
      `more than the ${GITHUB_SEARCH_RESULT_LIMIT} that GitHub search can return. Use a shorter range`,
  );
}

function isUnresolvedRepository(error: unknown): boolean {
  return error instanceof DataError && error.message.includes('Could not resolve to a Repository');
}

export class GitHubPullRequestSource implements PullRequestSource {
  constructor(private readonly api: GithubApi) {}

  async mergedPullRequests(repository: RepositoryRef, range: DateRange): Promise<PullRequestActivity[]> {
    const found: PullRequestActivity[] = [];
    const guard = new RateLimitGuard();
    const pages = new NestedConnectionPages(this.api, repository.host, guard);
    let cursor: string | null = null;
    do {
      if (cursor) guard.beforeNextRequest();
      const page: MergedPullRequestsPage = await this.fetchPage(repository, range, cursor);
      if (page.issueCount > GITHUB_SEARCH_RESULT_LIMIT) throw tooManyResults(repository, range, page.issueCount);
      guard.observe(page.rateLimit);
      for (const node of page.pullRequests) found.push(toActivity(await pages.complete(node)));
      cursor = page.nextCursor;
    } while (cursor);
    return found;
  }

  async repositoryExists(repository: RepositoryRef): Promise<boolean> {
    try {
      return toExistence(
        await this.api.executeApi(repository.host, REPOSITORY_DOCUMENT, repositoryVariables(repository)),
      );
    } catch (error) {
      if (isUnresolvedRepository(error)) return false;
      throw error;
    }
  }

  async countMergedPullRequests(repository: RepositoryRef, span: InstantRange): Promise<number> {
    return toCount(
      await this.api.executeApi(repository.host, MERGED_PULL_REQUEST_COUNT_DOCUMENT, countVariables(repository, span)),
    );
  }

  async pullRequest(repository: RepositoryRef, number: number): Promise<FetchedPullRequest | undefined> {
    const data = await this.api.executeApi(
      repository.host,
      PULL_REQUEST_DOCUMENT,
      pullRequestVariables(repository, number),
    );
    const { rateLimit, pullRequest } = toPullRequestResponse(data);
    if (!pullRequest) return undefined;
    const guard = new RateLimitGuard();
    guard.observe(rateLimit);
    return toFetched(await new NestedConnectionPages(this.api, repository.host, guard).complete(pullRequest));
  }

  private async fetchPage(
    repository: RepositoryRef,
    range: DateRange,
    cursor: string | null,
  ): Promise<MergedPullRequestsPage> {
    const data = await this.api.executeApi(
      repository.host,
      MERGED_PULL_REQUESTS_DOCUMENT,
      searchVariables(repository, range, cursor),
    );
    return toPage(data);
  }
}
