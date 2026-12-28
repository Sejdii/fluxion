import { DataError } from '@fluxion/insight';
import type { GithubApi } from '@fluxion/github';
import {
  COMMENT_NODES,
  DRAFT_EVENT_NODES,
  DRAFT_EVENT_TYPES,
  REVIEW_NODES,
  THREAD_NODES,
  COMMIT_NODES,
  AUTHOR_NODES,
  NESTED_PAGE_SIZE,
  PAGE_INFO,
  RATE_LIMIT,
  type Connection,
  type PullRequestNode,
  type ThreadNode,
  type CommitNode,
  type RateLimit,
} from '#src/adapters/github/merged-pull-requests-search.ts';

interface FollowUp {
  field: string;
  document: string;
}

type NodeType = 'PullRequest' | 'PullRequestReviewThread' | 'Commit';

function followUp(nodeType: NodeType, field: string, selection: string, extraArguments: string[] = []): FollowUp {
  const connectionArguments = [`first: ${NESTED_PAGE_SIZE}`, 'after: $cursor', ...extraArguments].join(', ');
  return {
    field,
    document: `
query($id: ID!, $cursor: String!) {
  ${RATE_LIMIT}
  node(id: $id) {
    ... on ${nodeType} {
      ${field}(${connectionArguments}) { ${PAGE_INFO} ${selection} }
    }
  }
}`,
  };
}

const COMMENTS = followUp('PullRequest', 'comments', COMMENT_NODES);
const REVIEWS = followUp('PullRequest', 'reviews', REVIEW_NODES);
const REVIEW_THREADS = followUp('PullRequest', 'reviewThreads', THREAD_NODES);
const THREAD_COMMENTS = followUp('PullRequestReviewThread', 'comments', COMMENT_NODES);
const COMMITS = followUp('PullRequest', 'commits', COMMIT_NODES);
const COMMIT_AUTHORS = followUp('Commit', 'authors', AUTHOR_NODES);
const DRAFT_EVENTS = followUp('PullRequest', 'timelineItems', DRAFT_EVENT_NODES, [DRAFT_EVENT_TYPES]);

interface FollowUpData {
  rateLimit: RateLimit | null;
  node: Record<string, Connection<unknown>> | null;
}

function rateLimitExhausted(rateLimit: RateLimit): DataError {
  return new DataError(
    `GitHub rate limit is too low to fetch the next page (${rateLimit.remaining} remaining). It resets at ${rateLimit.resetAt}`,
  );
}

export class RateLimitGuard {
  private latest: RateLimit | null = null;
  private highestCost = 0;

  observe(rateLimit: RateLimit | null): void {
    if (!rateLimit) return;
    this.latest = rateLimit;
    this.highestCost = Math.max(this.highestCost, rateLimit.cost);
  }

  beforeNextRequest(): void {
    if (this.latest && this.latest.remaining < this.highestCost) throw rateLimitExhausted(this.latest);
  }
}

function missingCursor(id: string, field: string): DataError {
  return new DataError(`GitHub said ${id} has more ${field} but gave no cursor to read them`);
}

export class NestedConnectionPages {
  constructor(
    private readonly api: GithubApi,
    private readonly host: string,
    private readonly guard: RateLimitGuard,
  ) {}

  async complete<T extends PullRequestNode>(node: T): Promise<T> {
    return {
      ...node,
      timelineItems: await this.allPages(node.id, DRAFT_EVENTS, node.timelineItems),
      comments: await this.allPages(node.id, COMMENTS, node.comments),
      reviews: await this.allPages(node.id, REVIEWS, node.reviews),
      reviewThreads: await this.threads(node.id, node.reviewThreads),
      commits: await this.commits(node.id, node.commits),
    };
  }

  private async threads(id: string, firstPage: Connection<ThreadNode>): Promise<Connection<ThreadNode>> {
    const all = await this.allPages(id, REVIEW_THREADS, firstPage);
    const nodes: ThreadNode[] = [];
    for (const thread of all.nodes)
      nodes.push({ ...thread, comments: await this.allPages(thread.id, THREAD_COMMENTS, thread.comments) });
    return { ...all, nodes };
  }

  private async commits(id: string, firstPage: Connection<CommitNode>): Promise<Connection<CommitNode>> {
    const all = await this.allPages(id, COMMITS, firstPage);
    const nodes: CommitNode[] = [];
    for (const { commit } of all.nodes)
      nodes.push({ commit: { ...commit, authors: await this.allPages(commit.id, COMMIT_AUTHORS, commit.authors) } });
    return { ...all, nodes };
  }

  private async allPages<T>(id: string, followUp: FollowUp, firstPage: Connection<T>): Promise<Connection<T>> {
    const nodes = [...firstPage.nodes];
    let pageInfo = firstPage.pageInfo;
    while (pageInfo.hasNextPage) {
      if (!pageInfo.endCursor) throw missingCursor(id, followUp.field);
      this.guard.beforeNextRequest();
      const data = (await this.api.executeApi(this.host, followUp.document, {
        id,
        cursor: pageInfo.endCursor,
      })) as FollowUpData;
      this.guard.observe(data.rateLimit);
      const page = data.node?.[followUp.field] as Connection<T> | undefined;
      if (!page) throw new DataError(`GitHub no longer returns ${followUp.field} of ${id}`);
      nodes.push(...page.nodes);
      pageInfo = page.pageInfo;
    }
    return { pageInfo, nodes };
  }
}
