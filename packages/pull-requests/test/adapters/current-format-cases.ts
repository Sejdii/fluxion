import { Account, deletedAccount, type PullRequestActivity } from '#src/domain/index.ts';

const stored = {
  number: 7,
  author: { login: 'ann', isBot: false },
  createdAt: '2026-04-01T00:00:00Z',
  mergedAt: '2026-04-03T00:00:00Z',
  additions: 4,
  deletions: 2,
  draftEvents: [],
  comments: [],
  reviewComments: [],
  reviews: [],
};

interface FormatCase {
  name: string;
  stored: unknown;
  loaded: PullRequestActivity;
}

export const currentFormatCases: FormatCase[] = [
  {
    name: 'aDeletedAccount',
    stored: {
      ...stored,
      author: null,
      comments: [{ actor: null, at: '2026-04-02T00:00:00Z' }],
      reviewComments: [{ actor: null, at: '2026-04-02T01:00:00Z' }],
      reviews: [{ actor: null, at: '2026-04-02T02:00:00Z', hasBody: true }],
    },
    loaded: {
      ...stored,
      state: 'merged',
      author: deletedAccount,
      comments: [{ actor: deletedAccount, at: '2026-04-02T00:00:00Z' }],
      reviewComments: [{ actor: deletedAccount, at: '2026-04-02T01:00:00Z' }],
      reviews: [{ actor: deletedAccount, at: '2026-04-02T02:00:00Z', hasBody: true }],
    },
  },
  {
    name: 'aMissingCommitAuthorLogin',
    stored: { ...stored, commitAuthors: [{ login: null, email: 'noreply@anthropic.com' }] },
    loaded: {
      ...stored,
      state: 'merged',
      author: new Account('ann', false),
      commitAuthors: [{ email: 'noreply@anthropic.com' }],
    },
  },
];
