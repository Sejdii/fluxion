import { Account, deletedAccount, type Actor } from '#src/domain/source/actor.ts';
import type {
  CommitAuthor,
  DraftEvent,
  FetchedPullRequest,
  PullRequestActivity,
  RepositoryRef,
  ReviewActivity,
  ReviewSubmission,
  UnmergedPullRequest,
} from '#src/domain/source/pull-request-source.ts';
import type { DateRange, InstantRange } from '@fluxion/insight';
import type { GraphqlVariables } from '@fluxion/github';

const PAGE_SIZE = 50;
export const NESTED_PAGE_SIZE = 100;
const THREAD_PAGE_SIZE = 20;
const COMMIT_PAGE_SIZE = 20;
const COMMIT_AUTHOR_PAGE_SIZE = 10;

export const GITHUB_SEARCH_RESULT_LIMIT = 1000;

export const RATE_LIMIT = 'rateLimit { cost remaining resetAt }';
export const PAGE_INFO = 'pageInfo { hasNextPage endCursor }';
export const COMMENT_NODES = 'nodes { createdAt author { login __typename } }';
export const REVIEW_NODES = 'nodes { submittedAt body author { login __typename } }';
export const THREAD_NODES = `nodes { id comments(first: ${NESTED_PAGE_SIZE}) { ${PAGE_INFO} ${COMMENT_NODES} } }`;
export const AUTHOR_NODES = 'nodes { email user { login } }';
export const COMMIT_NODES = `nodes { commit { id authors(first: ${COMMIT_AUTHOR_PAGE_SIZE}) { ${PAGE_INFO} ${AUTHOR_NODES} } } }`;
export const DRAFT_EVENT_TYPES = 'itemTypes: [READY_FOR_REVIEW_EVENT, CONVERT_TO_DRAFT_EVENT]';
export const DRAFT_EVENT_NODES = `nodes {
            __typename
            ... on ReadyForReviewEvent { createdAt }
            ... on ConvertToDraftEvent { createdAt }
          }`;

const PULL_REQUEST_FIELDS = `
        id
        number
        createdAt
        mergedAt
        additions
        deletions
        author { login __typename }
        timelineItems(first: ${NESTED_PAGE_SIZE}, ${DRAFT_EVENT_TYPES}) {
          ${PAGE_INFO}
          ${DRAFT_EVENT_NODES}
        }
        comments(first: ${NESTED_PAGE_SIZE}) { ${PAGE_INFO} ${COMMENT_NODES} }
        reviews(first: ${NESTED_PAGE_SIZE}) { ${PAGE_INFO} ${REVIEW_NODES} }
        reviewThreads(first: ${THREAD_PAGE_SIZE}) { ${PAGE_INFO} ${THREAD_NODES} }
        commits(first: ${COMMIT_PAGE_SIZE}) { ${PAGE_INFO} ${COMMIT_NODES} }`;

export const MERGED_PULL_REQUESTS_DOCUMENT = `
query($searchQuery: String!, $cursor: String) {
  ${RATE_LIMIT}
  search(query: $searchQuery, type: ISSUE, first: ${PAGE_SIZE}, after: $cursor) {
    issueCount
    pageInfo { hasNextPage endCursor }
    nodes {
      ... on PullRequest {${PULL_REQUEST_FIELDS}
      }
    }
  }
}`;

export const MERGED_PULL_REQUEST_COUNT_DOCUMENT = `
query($searchQuery: String!) {
  search(query: $searchQuery, type: ISSUE, first: 0) {
    issueCount
  }
}`;

export const REPOSITORY_DOCUMENT = `
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    id
  }
}`;

export const PULL_REQUEST_DOCUMENT = `
query($owner: String!, $name: String!, $number: Int!) {
  ${RATE_LIMIT}
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) {${PULL_REQUEST_FIELDS}
    }
  }
}`;

interface ActorNode {
  login: string;
  __typename: string;
}

export interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

export interface Connection<T> {
  pageInfo: PageInfo;
  nodes: T[];
}

export interface CommentNode {
  createdAt: string;
  author: ActorNode | null;
}

export interface DraftEventNode {
  __typename: string;
  createdAt: string;
}

export interface ReviewNode {
  submittedAt: string | null;
  body: string;
  author: ActorNode | null;
}

export interface ThreadNode {
  id: string;
  comments: Connection<CommentNode>;
}

export interface CommitAuthorNode {
  email: string;
  user: { login: string } | null;
}

export interface CommitNode {
  commit: { id: string; authors: Connection<CommitAuthorNode> };
}

export interface PullRequestNode {
  id: string;
  number: number;
  createdAt: string;
  mergedAt: string | null;
  additions: number;
  deletions: number;
  author: ActorNode | null;
  timelineItems: Connection<DraftEventNode>;
  comments: Connection<CommentNode>;
  reviews: Connection<ReviewNode>;
  reviewThreads: Connection<ThreadNode>;
  commits: Connection<CommitNode>;
}

export type SearchNode = PullRequestNode & { mergedAt: string };

export interface RateLimit {
  cost: number;
  remaining: number;
  resetAt: string;
}

export interface MergedPullRequestsPage {
  rateLimit: RateLimit | null;
  issueCount: number;
  nextCursor: string | null;
  pullRequests: SearchNode[];
}

export interface PullRequestResponse {
  rateLimit: RateLimit | null;
  pullRequest: PullRequestNode | null;
}

interface SearchData {
  rateLimit: RateLimit | null;
  search: {
    issueCount: number;
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    nodes: SearchNode[];
  };
}

function searchQueryOf(repository: RepositoryRef, from: string, to: string): string {
  return `repo:${repository.owner}/${repository.name} is:pr is:merged merged:${from}..${to}`;
}

export function countVariables(repository: RepositoryRef, { first, last }: InstantRange): GraphqlVariables {
  return { searchQuery: searchQueryOf(repository, first, last) };
}

export function toCount(raw: unknown): number {
  return (raw as { search: { issueCount: number } }).search.issueCount;
}

export function searchVariables(repository: RepositoryRef, range: DateRange, cursor: string | null): GraphqlVariables {
  const searchQuery = searchQueryOf(repository, range.since, range.until);
  return cursor ? { searchQuery, cursor } : { searchQuery };
}

function toActor(author: ActorNode | null): Actor {
  return author ? new Account(author.login, author.__typename === 'Bot') : deletedAccount;
}

function toDraftEvent(node: DraftEventNode): DraftEvent {
  return {
    kind: node.__typename === 'ReadyForReviewEvent' ? 'ready_for_review' : 'converted_to_draft',
    at: node.createdAt,
  };
}

function toReviews(nodes: ReviewNode[]): ReviewSubmission[] {
  return nodes.flatMap((node) =>
    node.submittedAt ? [{ actor: toActor(node.author), at: node.submittedAt, hasBody: node.body.trim() !== '' }] : [],
  );
}

function toReviewComments(threads: ThreadNode[]): ReviewActivity[] {
  return threads.flatMap((thread) =>
    thread.comments.nodes.map((comment) => ({ actor: toActor(comment.author), at: comment.createdAt })),
  );
}

function toCommitAuthors(commits: CommitNode[]): CommitAuthor[] {
  const authors = commits.flatMap(({ commit }) =>
    commit.authors.nodes.map(({ email, user }) => (user ? { login: user.login, email } : { email })),
  );
  return [...new Map(authors.map((author) => [`${author.login} ${author.email}`, author])).values()];
}

function toRecord(node: PullRequestNode): Omit<UnmergedPullRequest, 'state'> {
  return {
    number: node.number,
    author: toActor(node.author),
    createdAt: node.createdAt,
    additions: node.additions,
    deletions: node.deletions,
    draftEvents: node.timelineItems.nodes.map(toDraftEvent),
    comments: node.comments.nodes.map((comment) => ({ actor: toActor(comment.author), at: comment.createdAt })),
    reviewComments: toReviewComments(node.reviewThreads.nodes),
    reviews: toReviews(node.reviews.nodes),
    commitAuthors: toCommitAuthors(node.commits.nodes),
  };
}

export function toActivity(node: SearchNode): PullRequestActivity {
  return { ...toRecord(node), state: 'merged', mergedAt: node.mergedAt };
}

export function toFetched(node: PullRequestNode): FetchedPullRequest {
  const { mergedAt } = node;
  return mergedAt ? toActivity({ ...node, mergedAt }) : { ...toRecord(node), state: 'notMerged' };
}

export function toPullRequestResponse(raw: unknown): PullRequestResponse {
  const { rateLimit, repository } = raw as {
    rateLimit: RateLimit | null;
    repository: { pullRequest: PullRequestNode | null } | null;
  };
  return { rateLimit, pullRequest: repository?.pullRequest ?? null };
}

export function repositoryVariables(repository: RepositoryRef): GraphqlVariables {
  return { owner: repository.owner, name: repository.name };
}

export function toExistence(raw: unknown): boolean {
  return (raw as { repository: object | null }).repository !== null;
}

export function pullRequestVariables(repository: RepositoryRef, number: number): GraphqlVariables {
  return { owner: repository.owner, name: repository.name, number };
}

export function toPage(raw: unknown): MergedPullRequestsPage {
  const data = raw as SearchData;
  const { search } = data;
  return {
    rateLimit: data.rateLimit,
    issueCount: search.issueCount,
    nextCursor: search.pageInfo.hasNextPage ? search.pageInfo.endCursor : null,
    pullRequests: search.nodes,
  };
}
