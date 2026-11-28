export interface RepositoryRef {
  host: string;
  owner: string;
  name: string;
}

export interface DateRange {
  since: string;
  until: string;
}

export type ReadWindow = Partial<DateRange>;

export type Actor = { login: string; isBot: boolean } | null;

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

export interface PullRequestActivity {
  number: number;
  author: Actor;
  createdAt: string;
  mergedAt: string;
  additions: number;
  deletions: number;
  draftEvents: DraftEvent[];
  comments: ReviewActivity[];
  reviewComments: ReviewActivity[];
  reviews: ReviewSubmission[];
}

export interface FetchedPullRequest extends Omit<PullRequestActivity, 'mergedAt'> {
  mergedAt: string | null;
}

export type MonthListener = (month: DateRange) => void;

export interface PullRequestSource {
  mergedPullRequests(repository: RepositoryRef, range: DateRange, onMonthFetched?: MonthListener, window?: ReadWindow): Promise<PullRequestActivity[]>;
  repositoryExists(repository: RepositoryRef): Promise<boolean>;
  countMergedPullRequests(repository: RepositoryRef, range: DateRange): Promise<number>;
  pullRequest(repository: RepositoryRef, number: number): Promise<FetchedPullRequest | null>;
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
