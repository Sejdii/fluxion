import type { Actor, PullRequestActivity, ReviewActivity } from '@fluxion/core';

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

const FIELDS: Record<keyof PullRequestActivity, Check> = {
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
};

export const isPullRequest: Check = (value) =>
  isObject(value) && Object.entries(FIELDS).every(([key, check]) => check(value[key]));

function actorOf(actor: Actor): Actor {
  return actor && { login: actor.login, isBot: actor.isBot };
}

function activityOf({ actor, at }: ReviewActivity): ReviewActivity {
  return { actor: actorOf(actor), at };
}

export function recordOf(pullRequest: PullRequestActivity): PullRequestActivity {
  const { number, author, createdAt, mergedAt, additions, deletions, draftEvents, comments, reviewComments, reviews } =
    pullRequest;
  return {
    number,
    author: actorOf(author),
    createdAt,
    mergedAt,
    additions,
    deletions,
    draftEvents: draftEvents.map(({ kind, at }) => ({ kind, at })),
    comments: comments.map(activityOf),
    reviewComments: reviewComments.map(activityOf),
    reviews: reviews.map((review) => ({ ...activityOf(review), hasBody: review.hasBody })),
  };
}
