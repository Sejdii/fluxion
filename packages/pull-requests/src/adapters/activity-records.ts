import { Account, deletedAccount, type Actor } from '#src/domain/source/actor.ts';
import type {
  CommitAuthor,
  PullRequestActivity,
  ReviewActivity,
  ReviewSubmission,
} from '#src/domain/source/pull-request-source.ts';

type StoredActor = { login: string; isBot: boolean } | null;

type Stored<Activity extends ReviewActivity> = Omit<Activity, 'actor'> & { actor: StoredActor };

interface StoredCommitAuthor {
  login: string | null;
  email: string;
}

export interface StoredPullRequest extends Omit<
  PullRequestActivity,
  'state' | 'author' | 'comments' | 'reviewComments' | 'reviews' | 'commitAuthors'
> {
  author: StoredActor;
  comments: Stored<ReviewActivity>[];
  reviewComments: Stored<ReviewActivity>[];
  reviews: Stored<ReviewSubmission>[];
  commitAuthors?: StoredCommitAuthor[];
}

type Check = (value: unknown) => boolean;

const isText: Check = (value) => typeof value === 'string';
const isTime: Check = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value));
const isDraftKind: Check = (value) => value === 'ready_for_review' || value === 'converted_to_draft';
const isCount: Check = (value) => typeof value === 'number';
export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isActor: Check = (value) =>
  value === null || (isObject(value) && isText(value['login']) && typeof value['isBot'] === 'boolean');
const isActivity: Check = (value) => isObject(value) && isActor(value['actor']) && isTime(value['at']);
const listOf =
  (check: Check): Check =>
  (value) =>
    Array.isArray(value) && value.every(check);

const isCommitAuthor: Check = (value) =>
  isObject(value) && (value['login'] === null || isText(value['login'])) && isText(value['email']);
const optional =
  (check: Check): Check =>
  (value) =>
    value === undefined || check(value);

const FIELDS: Record<keyof StoredPullRequest, Check> = {
  number: isCount,
  author: isActor,
  createdAt: isTime,
  mergedAt: isTime,
  additions: isCount,
  deletions: isCount,
  draftEvents: listOf((value) => isObject(value) && isDraftKind(value['kind']) && isTime(value['at'])),
  comments: listOf(isActivity),
  reviewComments: listOf(isActivity),
  reviews: listOf((value) => isActivity(value) && typeof (value as Record<string, unknown>)['hasBody'] === 'boolean'),
  commitAuthors: optional(listOf(isCommitAuthor)),
};

export const isStoredPullRequest = (value: unknown): value is StoredPullRequest =>
  isObject(value) && Object.entries(FIELDS).every(([key, check]) => check(value[key]));

function actorOf(stored: StoredActor): Actor {
  return stored ? new Account(stored.login, stored.isBot) : deletedAccount;
}

function commitAuthorOf({ login, email }: StoredCommitAuthor): CommitAuthor {
  return login === null ? { email } : { login, email };
}

export function pullRequestOf(stored: StoredPullRequest): PullRequestActivity {
  const { author, comments, reviewComments, reviews, commitAuthors, ...rest } = stored;
  const activityOf = <Activity extends { actor: StoredActor }>(activity: Activity) => ({
    ...activity,
    actor: actorOf(activity.actor),
  });
  return {
    ...rest,
    state: 'merged',
    author: actorOf(author),
    comments: comments.map(activityOf),
    reviewComments: reviewComments.map(activityOf),
    reviews: reviews.map(activityOf),
    ...(commitAuthors ? { commitAuthors: commitAuthors.map(commitAuthorOf) } : {}),
  };
}

function storedActorOf(actor: Actor): StoredActor {
  return actor instanceof Account ? { login: actor.login, isBot: actor.isBot } : null;
}

function storedActivityOf({ actor, at }: ReviewActivity): Stored<ReviewActivity> {
  return { actor: storedActorOf(actor), at };
}

function storedCommitAuthorsOf(authors: CommitAuthor[] | undefined): { commitAuthors?: StoredCommitAuthor[] } {
  return authors ? { commitAuthors: authors.map(({ login, email }) => ({ login: login ?? null, email })) } : {};
}

export function storedPullRequestOf(pullRequest: PullRequestActivity): StoredPullRequest {
  const { number, author, createdAt, mergedAt, additions, deletions, draftEvents, comments, reviewComments, reviews } =
    pullRequest;
  const commitAuthors = storedCommitAuthorsOf(pullRequest.commitAuthors);
  return {
    number,
    author: storedActorOf(author),
    createdAt,
    mergedAt,
    additions,
    deletions,
    draftEvents: draftEvents.map(({ kind, at }) => ({ kind, at })),
    comments: comments.map(storedActivityOf),
    reviewComments: reviewComments.map(storedActivityOf),
    reviews: reviews.map((review) => ({ ...storedActivityOf(review), hasBody: review.hasBody })),
    ...commitAuthors,
  };
}
