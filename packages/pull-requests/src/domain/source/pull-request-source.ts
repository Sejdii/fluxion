import type { DateRange, InstantRange } from '@fluxion/insight';
import type { Actor } from '#src/domain/source/actor.ts';
import type { ReadWindow } from '#src/domain/calendar/date-range.ts';

export interface RepositoryRef {
  host: string;
  owner: string;
  name: string;
}

export interface DraftEvent {
  kind: 'ready_for_review' | 'converted_to_draft';
  at: string;
}

export interface ReviewActivity {
  actor: Actor;
  at: string;
}

export interface ReviewSubmission extends ReviewActivity {
  hasBody: boolean;
}

export interface CommitAuthor {
  login?: string;
  email: string;
}

export interface PullRequestRecord {
  number: number;
  author: Actor;
  createdAt: string;
  additions: number;
  deletions: number;
  draftEvents: DraftEvent[];
  comments: ReviewActivity[];
  reviewComments: ReviewActivity[];
  reviews: ReviewSubmission[];
  commitAuthors?: CommitAuthor[];
}

export interface PullRequestActivity extends PullRequestRecord {
  state: 'merged';
  mergedAt: string;
}

export interface NotMergedPullRequest extends PullRequestRecord {
  state: 'notMerged';
}

export type FetchedPullRequest = PullRequestActivity | NotMergedPullRequest;

export interface DamagedEntryReport {
  record(location: RepositoryRef, days: DateRange): void;
}

export interface ReadOptions {
  window?: ReadWindow;
  damaged?: DamagedEntryReport;
}

export type MonthListener = (month: DateRange) => void;

export interface PullRequestSource {
  mergedPullRequests(
    repository: RepositoryRef,
    range: DateRange,
    onMonthFetched?: MonthListener,
    options?: ReadOptions,
  ): Promise<PullRequestActivity[]>;
  repositoryExists(repository: RepositoryRef): Promise<boolean>;
  countMergedPullRequests(repository: RepositoryRef, span: InstantRange): Promise<number>;
  pullRequest(repository: RepositoryRef, number: number): Promise<FetchedPullRequest | undefined>;
}

export function repositoryKey(repository: RepositoryRef): string {
  return `${repository.host}:${repository.owner}/${repository.name}`;
}

export function displayName(repository: RepositoryRef): string {
  return `${repository.owner}/${repository.name}`;
}

export interface RepositoryFinder {
  find(): Promise<RepositoryRef[]>;
}
