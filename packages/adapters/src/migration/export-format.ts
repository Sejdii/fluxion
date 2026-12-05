import {
  DataError,
  locationName,
  type Actor,
  type PullRequestActivity,
  type RepositoryExport,
  type ReviewActivity,
} from '@fluxion/core';
import { repositoryOf } from './fields.js';

const FORMAT_VERSION = 1;

type Check = (value: unknown) => boolean;

const isText: Check = (value) => typeof value === 'string';
const isDay: Check = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const isTime: Check = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value));
const isDraftKind: Check = (value) => value === 'ready_for_review' || value === 'converted_to_draft';
const isCount: Check = (value) => typeof value === 'number';
const isObject = (value: unknown): value is Record<string, unknown> =>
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

const isPullRequest: Check = (value) =>
  isObject(value) && Object.entries(FIELDS).every(([key, check]) => check(value[key]));

function actorOf(actor: Actor): Actor {
  return actor && { login: actor.login, isBot: actor.isBot };
}

function activityOf({ actor, at }: ReviewActivity): ReviewActivity {
  return { actor: actorOf(actor), at };
}

function recordOf(pullRequest: PullRequestActivity): PullRequestActivity {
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
  if (version !== FORMAT_VERSION)
    throw new DataError(
      `Export ${file} has format version ${String(version)}, but this Fluxion reads version ${FORMAT_VERSION}`,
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
